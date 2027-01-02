import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { fromDay, toDay } from "@/lib/dates";
import { ISSUE_TYPES, PRIORITIES, PRIORITY_LABEL, shapesOf, TYPE_LABEL } from "@/lib/labels";
import type { Actor } from "../auth";
import { issueAccess, projectAccess, projectPeople } from "../access";
import { db, Prisma, type Tx } from "../db";
import { badRequest, conflict } from "../errors";
import { emit } from "../events";
import { runAutomations, type AutomationEvent } from "./automations";
import { issueLink, notify } from "./notifications";
import { lastRank, rankFor } from "./rank";

const id = z.string().min(1).max(40);
const day = z.iso.date();
const fields = {
  title: z.string().trim().min(1, "Escreva um título para a tarefa.").max(255),
  description: z.string().max(100_000),
  type: z.enum(ISSUE_TYPES),
  statusId: id,
  priority: z.enum(PRIORITIES),
  assigneeId: id.nullable(),
  epicId: id.nullable(),
  sprintId: id.nullable(),
  versionId: id.nullable(),
  storyPoints: z.number().min(0).max(999).nullable(),
  startDate: day.nullable(),
  dueDate: day.nullable(),
  labels: z.array(z.string().trim().min(1).max(40).regex(/^\S+$/, "Labels não podem ter espaços.")).max(20),
  componentIds: z.array(id).max(30),
};
export const createIssueSchema = z.object({
  ...z.object(fields).partial().shape,
  title: fields.title,
  type: fields.type.default("TASK"),
  parentId: id.nullish(),
});
export const updateIssueSchema = z.object(fields).partial().extend({ baseUpdatedAt: z.string().optional() });
export const moveIssueSchema = z.object({
  statusId: id.optional(),
  sprintId: id.nullable().optional(),
  aboveId: id.nullish(),
  belowId: id.nullish(),
});
type Patch = z.infer<typeof updateIssueSchema>;

export const cleanHtml = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "em", "s", "u", "code", "pre", "blockquote", "h1", "h2", "h3", "ul", "ol", "li", "hr", "a"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }) },
  });

export const cardInclude = {
  project: { select: { key: true } },
  labels: { include: { label: true } },
  components: true,
  blockedBy: { select: { blockerId: true } },
  _count: { select: { comments: true, attachments: true, subtasks: { where: { deletedAt: null } } } },
} satisfies Prisma.IssueInclude;

type CardRow = Prisma.IssueGetPayload<{ include: typeof cardInclude }>;

export const toCard = (i: CardRow) => ({
  id: i.id,
  key: `${i.project.key}-${i.number}`,
  number: i.number,
  projectId: i.projectId,
  projectKey: i.project.key,
  type: i.type,
  title: i.title,
  statusId: i.statusId,
  priority: i.priority,
  assigneeId: i.assigneeId,
  reporterId: i.reporterId,
  epicId: i.epicId,
  parentId: i.parentId,
  sprintId: i.sprintId,
  versionId: i.versionId,
  storyPoints: i.storyPoints,
  startDate: toDay(i.startDate),
  dueDate: toDay(i.dueDate),
  rank: i.rank,
  resolvedAt: i.resolvedAt?.toISOString() ?? null,
  createdAt: i.createdAt.toISOString(),
  updatedAt: i.updatedAt.toISOString(),
  labels: i.labels.map((l) => l.label.name).sort(),
  componentIds: i.components.map((c) => c.componentId),
  blockedByIds: i.blockedBy.map((b) => b.blockerId),
  comments: i._count.comments,
  attachments: i._count.attachments,
  subtasks: i._count.subtasks,
});
export type IssueCard = ReturnType<typeof toCard>;

async function checkReferences(tx: Tx, project: { id: string; workspaceId: string }, patch: Patch, type: string) {
  const projectId = project.id;
  if (patch.assigneeId) {
    const people = await projectPeople(projectId, project.workspaceId);
    if (!people.some((p) => p.id === patch.assigneeId)) throw badRequest("Essa pessoa não participa do projeto.");
  }
  if (patch.epicId) {
    if (type === "EPIC" || type === "SUBTASK") throw badRequest("Epics e subtarefas não podem ser vinculadas a uma epic.");
    if (!(await tx.issue.count({ where: { id: patch.epicId, projectId, type: "EPIC", deletedAt: null } }))) throw badRequest("Epic inválida.");
  }
  if (patch.sprintId) {
    if (type === "EPIC") throw badRequest("Epics não entram em sprints.");
    if (!(await tx.sprint.count({ where: { id: patch.sprintId, projectId, state: { not: "COMPLETED" } } })))
      throw badRequest("Escolha um sprint planejado ou ativo deste projeto.");
  }
  if (patch.versionId && !(await tx.projectVersion.count({ where: { id: patch.versionId, projectId } }))) throw badRequest("Versão inválida.");
  if (patch.componentIds?.length) {
    const ids = [...new Set(patch.componentIds)];
    if ((await tx.component.count({ where: { id: { in: ids }, projectId } })) !== ids.length) throw badRequest("Componente inválido.");
  }
}

export async function setLabels(tx: Tx, workspaceId: string, issueId: string, names: string[]) {
  await tx.issueLabel.deleteMany({ where: { issueId } });
  for (const name of new Set(names)) {
    const label = await tx.label.upsert({ where: { workspaceId_name: { workspaceId, name } }, create: { workspaceId, name }, update: {} });
    await tx.issueLabel.create({ data: { issueId, labelId: label.id } });
  }
}

/** Mantém SprintIssue em dia: fecha a permanência atual e abre outra. */
export async function trackSprint(tx: Tx, issueId: string, fromId: string | null, toId: string | null) {
  if (fromId) await tx.sprintIssue.updateMany({ where: { issueId, sprintId: fromId, removedAt: null }, data: { removedAt: new Date() } });
  if (toId) await tx.sprintIssue.create({ data: { issueId, sprintId: toId } });
}

export async function createIssue(actor: Actor, projectRef: string, input: z.infer<typeof createIssueSchema>) {
  const { project } = await projectAccess(actor, projectRef, "issue.create");
  const { labels, componentIds, parentId, ...data } = input;
  if (data.startDate && data.dueDate && data.startDate > data.dueDate) throw badRequest("O início precisa ser antes do vencimento.");

  const { issue, link } = await db.$transaction(async (tx) => {
    let type = data.type;
    if (parentId) {
      const parent = await tx.issue.findFirst({ where: { id: parentId, projectId: project.id, deletedAt: null } });
      if (!parent || parent.type === "SUBTASK" || parent.type === "EPIC") throw badRequest("Escolha uma story, task ou bug como tarefa principal.");
      type = "SUBTASK";
      data.sprintId = parent.sprintId;
    } else if (type === "SUBTASK") throw badRequest("Subtarefas precisam de uma tarefa principal.");
    await checkReferences(tx, project, { ...data, componentIds, sprintId: parentId ? undefined : data.sprintId }, type);

    const status = data.statusId
      ? await tx.issueStatus.findFirst({ where: { id: data.statusId, projectId: project.id } })
      : await tx.issueStatus.findFirst({ where: { projectId: project.id }, orderBy: { position: "asc" } });
    if (!status) throw badRequest("Status inválido.");
    const { issueCounter: number } = await tx.project.update({ where: { id: project.id }, data: { issueCounter: { increment: 1 } } });
    const issue = await tx.issue.create({
      data: {
        ...data,
        type,
        parentId,
        number,
        projectId: project.id,
        statusId: status.id,
        reporterId: actor.userId,
        description: cleanHtml(data.description ?? ""),
        startDate: data.startDate ? fromDay(data.startDate) : null,
        dueDate: data.dueDate ? fromDay(data.dueDate) : null,
        resolvedAt: status.category === "DONE" ? new Date() : null,
        rank: await lastRank(tx, project.id),
        components: { create: [...new Set(componentIds ?? [])].map((componentId) => ({ componentId })) },
      },
    });
    if (labels?.length) await setLabels(tx, actor.workspaceId, issue.id, labels);
    if (issue.sprintId) await trackSprint(tx, issue.id, null, issue.sprintId);
    await tx.activityLog.create({
      data: { projectId: project.id, issueId: issue.id, actorId: actor.userId, action: "issue.created", toId: status.id, toValue: status.name },
    });
    const link = issueLink(project.key, number);
    await notify(
      tx,
      [issue.assigneeId],
      { workspaceId: actor.workspaceId, type: "assigned", title: `${actor.name} atribuiu ${project.key}-${number} a você: ${issue.title}`, link, issueId: issue.id, projectId: project.id },
      actor.userId,
    );
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
    return { issue, link };
  });
  await runAutomations([{ trigger: "ISSUE_CREATED", projectId: project.id, issueId: issue.id }]);
  return { id: issue.id, key: `${project.key}-${issue.number}`, link };
}

export async function updateIssue(actor: Actor, ref: string, patch: Patch, neighbours?: { aboveId?: string | null; belowId?: string | null }) {
  const { issue: target, project } = await issueAccess(actor, ref, "issue.edit");
  const events: AutomationEvent[] = [];

  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Issue" WHERE id = ${target.id} FOR UPDATE`;
    const before = await tx.issue.findUniqueOrThrow({
      where: { id: target.id },
      include: { status: true, assignee: true, sprint: true, epic: true, version: true, labels: { include: { label: true } }, components: { include: { component: true } } },
    });
    if (patch.baseUpdatedAt && before.updatedAt.toISOString() !== patch.baseUpdatedAt) {
      const changed = await tx.activityLog.count({
        where: { issueId: before.id, field: patch.description !== undefined ? "description" : "title", createdAt: { gt: new Date(patch.baseUpdatedAt) } },
      });
      if (changed) throw conflict("Outra pessoa alterou este texto enquanto você editava. Copie sua versão, reabra a tarefa e aplique de novo.");
    }
    const type = patch.type ?? before.type;
    if (patch.type && patch.type !== before.type && (before.type === "SUBTASK" || patch.type === "SUBTASK")) {
      throw badRequest("Não é possível converter de ou para subtarefa.");
    }
    if (before.type === "SUBTASK" && patch.sprintId !== undefined && patch.sprintId !== before.sprintId) {
      throw badRequest("A subtarefa acompanha o sprint da tarefa principal.");
    }
    await checkReferences(tx, project, { ...patch, sprintId: patch.sprintId === before.sprintId ? undefined : patch.sprintId }, type);

    const data: Prisma.IssueUncheckedUpdateInput = {};
    const log: { field: string; from: string | null; to: string | null; fromId?: string | null; toId?: string | null }[] = [];
    const names = { workspaceId: actor.workspaceId, projectId: project.id, issueId: before.id, link: issueLink(project.key, before.number) };
    const key = `${project.key}-${before.number}`;

    if (patch.title !== undefined && patch.title !== before.title) {
      data.title = patch.title;
      log.push({ field: "title", from: before.title, to: patch.title });
    }
    if (patch.description !== undefined) {
      const html = cleanHtml(patch.description);
      if (html !== before.description) {
        data.description = html;
        log.push({ field: "description", from: null, to: null });
      }
    }
    if (patch.type && patch.type !== before.type) {
      data.type = patch.type;
      if (patch.type === "EPIC") Object.assign(data, { epicId: null, sprintId: null });
      if (before.type === "EPIC") await tx.issue.updateMany({ where: { epicId: before.id }, data: { epicId: null } });
      log.push({ field: "type", from: TYPE_LABEL[before.type], to: TYPE_LABEL[patch.type] });
    }
    if (patch.priority && patch.priority !== before.priority) {
      data.priority = patch.priority;
      log.push({ field: "priority", from: PRIORITY_LABEL[before.priority], to: PRIORITY_LABEL[patch.priority] });
      events.push({ trigger: "PRIORITY_CHANGED", projectId: project.id, issueId: before.id });
    }
    if (patch.statusId && patch.statusId !== before.statusId) {
      const next = await tx.issueStatus.findFirst({ where: { id: patch.statusId, projectId: project.id } });
      if (!next) throw badRequest("Status inválido.");
      const workflow = await tx.workflow.findUnique({ where: { projectId: project.id }, include: { transitions: true } });
      if (workflow?.restricted && !workflow.transitions.some((t) => t.fromId === before.statusId && t.toId === next.id)) {
        throw badRequest(`O fluxo deste projeto não permite passar de "${before.status.name}" para "${next.name}".`);
      }
      data.statusId = next.id;
      if (next.category === "DONE" && before.status.category !== "DONE") {
        data.resolvedAt = new Date();
        events.push({ trigger: "ISSUE_DONE", projectId: project.id, issueId: before.id });
      }
      if (next.category !== "DONE") data.resolvedAt = null;
      log.push({ field: "status", from: before.status.name, to: next.name, fromId: before.statusId, toId: next.id });
      events.push({ trigger: "STATUS_CHANGED", projectId: project.id, issueId: before.id });
      await notify(tx, [before.assigneeId, before.reporterId], { ...names, type: "status", title: `${actor.name} moveu ${key} para ${next.name}: ${before.title}` }, actor.userId);
    }
    if (patch.assigneeId !== undefined && patch.assigneeId !== before.assigneeId) {
      const next = patch.assigneeId ? await tx.user.findUnique({ where: { id: patch.assigneeId } }) : null;
      data.assigneeId = patch.assigneeId;
      log.push({ field: "assignee", from: before.assignee?.name ?? null, to: next?.name ?? null });
      events.push({ trigger: "ASSIGNEE_CHANGED", projectId: project.id, issueId: before.id });
      await notify(tx, [patch.assigneeId], { ...names, type: "assigned", title: `${actor.name} atribuiu ${key} a você: ${before.title}` }, actor.userId);
    }
    const sprintId = data.sprintId === null ? null : patch.sprintId;
    if (sprintId !== undefined && sprintId !== before.sprintId) {
      const next = sprintId ? await tx.sprint.findUnique({ where: { id: sprintId } }) : null;
      data.sprintId = sprintId;
      log.push({ field: "sprint", from: before.sprint?.name ?? null, to: next?.name ?? null });
      const children = await tx.issue.findMany({ where: { parentId: before.id, deletedAt: null } });
      for (const item of [before, ...children]) await trackSprint(tx, item.id, item.sprintId, sprintId);
      await tx.issue.updateMany({ where: { parentId: before.id }, data: { sprintId } });
    }
    if (patch.epicId !== undefined && patch.epicId !== before.epicId) {
      const next = patch.epicId ? await tx.issue.findUnique({ where: { id: patch.epicId } }) : null;
      data.epicId = patch.epicId;
      log.push({ field: "epic", from: before.epic?.title ?? null, to: next?.title ?? null });
    }
    if (patch.versionId !== undefined && patch.versionId !== before.versionId) {
      const next = patch.versionId ? await tx.projectVersion.findUnique({ where: { id: patch.versionId } }) : null;
      data.versionId = patch.versionId;
      log.push({ field: "version", from: before.version?.name ?? null, to: next?.name ?? null });
    }
    if (patch.storyPoints !== undefined && patch.storyPoints !== before.storyPoints) {
      data.storyPoints = patch.storyPoints;
      log.push({ field: "storyPoints", from: before.storyPoints?.toString() ?? null, to: patch.storyPoints?.toString() ?? null });
    }
    for (const field of ["startDate", "dueDate"] as const) {
      const value = patch[field];
      if (value !== undefined && value !== toDay(before[field])) {
        data[field] = value ? fromDay(value) : null;
        log.push({ field, from: toDay(before[field]), to: value });
      }
    }
    const start = patch.startDate !== undefined ? patch.startDate : toDay(before.startDate);
    const due = patch.dueDate !== undefined ? patch.dueDate : toDay(before.dueDate);
    if ((data.startDate || data.dueDate) && start && due && start > due) throw badRequest("O início precisa ser antes do vencimento.");
    if (patch.labels) {
      const old = before.labels.map((l) => l.label.name).sort().join(", ");
      const next = [...new Set(patch.labels)].sort().join(", ");
      if (old !== next) {
        await setLabels(tx, actor.workspaceId, before.id, patch.labels);
        log.push({ field: "labels", from: old || null, to: next || null });
      }
    }
    if (patch.componentIds) {
      const ids = [...new Set(patch.componentIds)];
      const next = await tx.component.findMany({ where: { id: { in: ids } }, orderBy: { name: "asc" } });
      const old = before.components.map((c) => c.component.name).sort().join(", ");
      if (old !== next.map((c) => c.name).join(", ")) {
        await tx.issueComponent.deleteMany({ where: { issueId: before.id } });
        await tx.issueComponent.createMany({ data: ids.map((componentId) => ({ issueId: before.id, componentId })) });
        log.push({ field: "components", from: old || null, to: next.map((c) => c.name).join(", ") || null });
      }
    }
    if (neighbours) data.rank = await rankFor(tx, project.id, before.id, neighbours.aboveId, neighbours.belowId);
    if (!log.length && !neighbours) return;

    await tx.issue.update({ where: { id: before.id }, data: { ...data, updatedAt: new Date() } });
    await tx.activityLog.createMany({
      data: log.map((l) => ({
        projectId: project.id, issueId: before.id, actorId: actor.userId, action: "issue.updated",
        field: l.field, fromValue: l.from, toValue: l.to, fromId: l.fromId, toId: l.toId,
      })),
    });
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: before.id });
  });
  await runAutomations(events);
  return { id: target.id };
}

export async function deleteIssue(actor: Actor, ref: string) {
  const { issue, project } = await issueAccess(actor, ref, "issue.delete");
  await db.$transaction(async (tx) => {
    const now = new Date();
    const affected = await tx.issue.findMany({ where: { OR: [{ id: issue.id }, { parentId: issue.id }], deletedAt: null } });
    for (const item of affected) await trackSprint(tx, item.id, item.sprintId, null);
    await tx.issue.updateMany({ where: { id: { in: affected.map((i) => i.id) } }, data: { deletedAt: now } });
    await tx.issue.updateMany({ where: { epicId: issue.id }, data: { epicId: null } });
    await tx.issueDependency.deleteMany({ where: { OR: [{ blockerId: issue.id }, { blockedId: issue.id }] } });
    await tx.activityLog.create({
      data: { projectId: project.id, actorId: actor.userId, action: "issue.deleted", fromValue: `${project.key}-${issue.number} ${issue.title}` },
    });
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
  });
}

export async function addDependency(actor: Actor, blockedRef: string, blockerRef: string) {
  const { issue: blocked, project } = await issueAccess(actor, blockedRef, "issue.edit");
  const { issue: blocker } = await issueAccess(actor, blockerRef, "view");
  if (blocker.id === blocked.id) throw badRequest("Uma tarefa não pode bloquear a si mesma.");
  await db.$transaction(async (tx) => {
    const cycle = await tx.$queryRaw<unknown[]>`
      WITH RECURSIVE chain(id) AS (
        SELECT "blockerId" FROM "IssueDependency" WHERE "blockedId" = ${blocker.id}
        UNION SELECT d."blockerId" FROM "IssueDependency" d JOIN chain c ON d."blockedId" = c.id
      ) SELECT id FROM chain WHERE id = ${blocked.id}`;
    if (cycle.length) throw badRequest("Essa dependência criaria um ciclo entre as tarefas.");
    await tx.issueDependency.create({ data: { blockerId: blocker.id, blockedId: blocked.id } });
    await tx.activityLog.create({
      data: { projectId: project.id, issueId: blocked.id, actorId: actor.userId, action: "issue.updated", field: "dependency", toValue: blockerRef.toUpperCase() },
    });
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: blocked.id });
  });
}

export async function issueDetail(actor: Actor, ref: string) {
  const { issue, project, role } = await issueAccess(actor, ref, "view");
  const row = await db.issue.findUniqueOrThrow({
    where: { id: issue.id },
    include: {
      ...cardInclude,
      subtasks: { where: { deletedAt: null }, include: cardInclude, orderBy: { rank: "asc" } },
      epicIssues: { where: { deletedAt: null }, include: cardInclude, orderBy: { rank: "asc" } },
      parent: { include: { project: { select: { key: true } } } },
      blockedBy: { include: { blocker: { include: { project: true, status: true } } } },
      blocks: { include: { blocked: { include: { project: true, status: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploader: { select: { name: true } } } },
      comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true, avatarColor: true } } } },
      commits: { orderBy: { committedAt: "desc" }, take: 100, include: { repo: { select: { fullName: true } } } },
      activities: { orderBy: { createdAt: "desc" }, take: 200, include: { actor: { select: { name: true, avatarColor: true } } } },
    },
  });
  const ref_ = (i: { id: string; number: number; title: string; project: { key: string }; status: { name: string; category: string } }) => ({
    id: i.id, key: `${i.project.key}-${i.number}`, title: i.title, status: i.status.name, category: i.status.category,
  });
  return {
    ...toCard(row),
    role,
    projectName: project.name,
    archived: !!project.archivedAt,
    description: row.description,
    parent: row.parent && { key: `${row.parent.project.key}-${row.parent.number}`, title: row.parent.title },
    children: (row.type === "EPIC" ? row.epicIssues : row.subtasks).map(toCard),
    blockedBy: row.blockedBy.filter((d) => !d.blocker.deletedAt).map((d) => ref_(d.blocker)),
    blocks: row.blocks.filter((d) => !d.blocked.deletedAt).map((d) => ref_(d.blocked)),
    attachmentList: row.attachments.map((a) => ({ id: a.id, fileName: a.fileName, mimeType: a.mimeType, size: a.size, uploader: a.uploader.name, uploaderId: a.uploaderId, createdAt: a.createdAt.toISOString() })),
    commentList: row.comments.map((c) => ({ id: c.id, body: c.body, authorId: c.authorId, author: c.author, createdAt: c.createdAt.toISOString(), edited: c.updatedAt.getTime() - c.createdAt.getTime() > 1000 })),
    commits: row.commits.map((c) => ({ sha: c.sha, title: c.message.split("\n")[0], author: c.author, repo: c.repo.fullName, url: `https://github.com/${c.repo.fullName}/commit/${c.sha}`, committedAt: c.committedAt.toISOString() })),
    activity: row.activities.map(({ projectId: _p, issueId: _i, createdAt, ...a }) => ({ ...a, createdAt: createdAt.toISOString() })),
  };
}
export type IssueDetail = Awaited<ReturnType<typeof issueDetail>>;

/** Forma com que cada situação aparece na tela, por identificador, para telas que juntam vários projetos. */
export async function statusShapes(projectIds: string[]) {
  const ids = [...new Set(projectIds)];
  const all = await db.issueStatus.findMany({ where: { projectId: { in: ids } }, orderBy: { position: "asc" } });
  return new Map(ids.flatMap((id) => [...shapesOf(all.filter((s) => s.projectId === id))]));
}
