import { z } from "zod";
import { toDay } from "@/lib/dates";
import { can, effectiveRole } from "@/lib/permissions";
import { projectAccess, projectPeople, visibleProjects } from "../access";
import type { Actor } from "../auth";
import { db, type Tx } from "../db";
import { badRequest, forbidden, notFound } from "../errors";
import { emit } from "../events";
import { parse, route } from "../http";

const fields = z.object({
  name: z.string().trim().min(2, "Dê um nome ao projeto.").max(80),
  key: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,9}$/, "A chave usa de 2 a 10 letras ou números e começa com letra."),
  description: z.string().trim().max(2000),
  icon: z.string().max(30),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  type: z.enum(["SCRUM", "KANBAN", "TASKS"]),
  methodology: z.string().trim().max(120),
  leadId: z.string().nullable(),
});
const createSchema = fields.partial().required({ name: true, key: true, type: true }).extend({ memberIds: z.array(z.string()).max(200).default([]) });
const changed = (tx: Tx, actor: Actor, projectId: string) => emit(tx, { workspaceId: actor.workspaceId, kind: "project", projectId });

async function checkPeople(workspaceId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  if ((await db.workspaceMember.count({ where: { workspaceId, userId: { in: unique } } })) !== unique.length) throw badRequest("Só pessoas deste espaço podem participar do projeto.");
}

route("GET", "/projects", async ({ actor }) => {
  const rows = await db.project.findMany({
    where: visibleProjects(actor),
    include: { lead: { select: { name: true, avatarColor: true } }, favorites: { where: { userId: actor.userId } }, members: true, _count: { select: { issues: { where: { deletedAt: null } } } } },
    orderBy: { name: "asc" },
  });
  return rows.map((p) => ({
    id: p.id, key: p.key, name: p.name, description: p.description, icon: p.icon, color: p.color, type: p.type, lead: p.lead,
    favorite: p.favorites.length > 0, archived: !!p.archivedAt, memberCount: p.members.length, issueCount: p._count.issues,
    role: effectiveRole(actor.role, p.members.find((m) => m.userId === actor.userId)?.role),
  }));
});

route("POST", "/projects", async ({ actor, req }) => {
  if (!can(actor.role, "project.create")) throw forbidden();
  const { memberIds, ...data } = await parse(req, createSchema);
  const people = [...new Set([actor.userId, ...memberIds, ...(data.leadId ? [data.leadId] : [])])];
  await checkPeople(actor.workspaceId, people);
  const roles = new Map((await db.workspaceMember.findMany({ where: { workspaceId: actor.workspaceId, userId: { in: people } } })).map((m) => [m.userId, m.role]));
  const project = await db.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        ...data, workspaceId: actor.workspaceId, leadId: data.leadId ?? actor.userId,
        members: { create: people.map((userId) => ({ userId, role: userId === actor.userId || userId === data.leadId ? "MANAGER" : roles.get(userId)! })) },
        statuses: { create: [{ name: "To Do", category: "TODO", position: 0 }, { name: "In Progress", category: "DOING", position: 1 }, { name: "In Review", category: "DOING", position: 2 }, { name: "Done", category: "DONE", position: 3 }] },
        workflow: { create: {} },
      },
    });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "project.created", toValue: project.name } });
    await changed(tx, actor, project.id);
    return project;
  });
  return { id: project.id, key: project.key };
});

route("GET", "/projects/:ref", async ({ actor, params }) => {
  const { project, role } = await projectAccess(actor, params.ref, "view");
  const [people, statuses, sprints, components, versions, workflow, labels, favorite, repos] = await Promise.all([
    projectPeople(project.id, actor.workspaceId),
    db.issueStatus.findMany({ where: { projectId: project.id }, orderBy: { position: "asc" } }),
    db.sprint.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" } }),
    db.component.findMany({ where: { projectId: project.id }, orderBy: { name: "asc" } }),
    db.projectVersion.findMany({ where: { projectId: project.id }, orderBy: [{ releaseDate: "asc" }, { name: "asc" }] }),
    db.workflow.findUnique({ where: { projectId: project.id }, include: { transitions: true } }),
    db.label.findMany({ where: { workspaceId: actor.workspaceId }, orderBy: { name: "asc" } }),
    db.projectFavorite.count({ where: { projectId: project.id, userId: actor.userId } }),
    db.githubRepo.count({ where: { projectId: project.id } }),
  ]);
  return {
    id: project.id, key: project.key, name: project.name, description: project.description, icon: project.icon, color: project.color, type: project.type,
    methodology: project.methodology, leadId: project.leadId, archived: !!project.archivedAt, favorite: favorite > 0, role, people,
    statuses: statuses.map(({ projectId: _p, ...s }) => s),
    sprints: sprints.map((s) => ({ id: s.id, name: s.name, goal: s.goal, state: s.state, startDate: toDay(s.startDate), endDate: toDay(s.endDate), completedAt: s.completedAt?.toISOString() ?? null, committedPoints: s.committedPoints, completedPoints: s.completedPoints })),
    components: components.map(({ id, name, description }) => ({ id, name, description })),
    versions: versions.map((v) => ({ id: v.id, name: v.name, description: v.description, releaseDate: toDay(v.releaseDate), released: !!v.releasedAt })),
    workflow: { restricted: workflow?.restricted ?? false, transitions: workflow?.transitions.map((t) => ({ fromId: t.fromId, toId: t.toId })) ?? [] },
    labels: labels.map((l) => l.name),
    github: repos > 0,
  };
});

route("PATCH", "/projects/:ref", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const { archived, ...data } = await parse(req, fields.omit({ key: true }).partial().extend({ archived: z.boolean().optional() }));
  if (data.leadId) await checkPeople(actor.workspaceId, [data.leadId]);
  await db.$transaction(async (tx) => {
    await tx.project.update({ where: { id: project.id }, data: { ...data, ...(archived !== undefined && { archivedAt: archived ? new Date() : null }) } });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: archived === undefined ? "project.updated" : archived ? "project.archived" : "project.restored" } });
    await changed(tx, actor, project.id);
  });
});

route("DELETE", "/projects/:ref", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.delete");
  const { confirm } = await parse(req, z.object({ confirm: z.string() }));
  if (confirm !== project.key) throw badRequest("Digite a chave do projeto para confirmar.");
  await db.$transaction(async (tx) => {
    // Exclusão lógica; a chave é liberada para um novo projeto.
    await tx.project.update({ where: { id: project.id }, data: { deletedAt: new Date(), key: `${project.key}~${project.id}` } });
    await tx.notification.deleteMany({ where: { projectId: project.id } });
    await changed(tx, actor, project.id);
  });
});

route("PUT", "/projects/:ref/favorite", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "view");
  const { favorite } = await parse(req, z.object({ favorite: z.boolean() }));
  const key = { projectId: project.id, userId: actor.userId };
  if (favorite) await db.projectFavorite.upsert({ where: { projectId_userId: key }, create: key, update: {} });
  else await db.projectFavorite.deleteMany({ where: key });
});

route("PUT", "/projects/:ref/members/:userId", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const { role } = await parse(req, z.object({ role: z.enum(["MANAGER", "MEMBER", "VIEWER"]) }));
  await checkPeople(actor.workspaceId, [params.userId]);
  const key = { projectId: project.id, userId: params.userId };
  await db.projectMember.upsert({ where: { projectId_userId: key }, create: { ...key, role }, update: { role } });
  await changed(db, actor, project.id);
});

route("DELETE", "/projects/:ref/members/:userId", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.$transaction(async (tx) => {
    await tx.projectMember.delete({ where: { projectId_userId: { projectId: project.id, userId: params.userId } } });
    await tx.issue.updateMany({ where: { projectId: project.id, assigneeId: params.userId }, data: { assigneeId: null } });
    await changed(tx, actor, project.id);
  });
});

/** Recebe a lista completa de colunas; as que saírem precisam de um destino para as tarefas. */
route("PUT", "/projects/:ref/statuses", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const { statuses, moveTo } = await parse(req, z.object({
    statuses: z.array(z.object({ id: z.string().optional(), name: z.string().trim().min(1, "Toda coluna precisa de um nome.").max(40), category: z.enum(["TODO", "DOING", "DONE"]), wipLimit: z.number().int().min(1).max(999).nullable() })).min(2).max(15),
    moveTo: z.record(z.string(), z.string()).default({}),
  }));
  if (!statuses.some((s) => s.category === "DONE") || !statuses.some((s) => s.category !== "DONE")) throw badRequest("Mantenha ao menos uma coluna de conclusão e uma de trabalho aberto.");
  if (new Set(statuses.map((s) => s.name.toLowerCase())).size !== statuses.length) throw badRequest("Há colunas com o mesmo nome.");
  await db.$transaction(async (tx) => {
    const current = await tx.issueStatus.findMany({ where: { projectId: project.id } });
    const kept = new Set(statuses.map((s) => s.id).filter(Boolean));
    if ([...kept].some((id) => !current.some((c) => c.id === id))) throw badRequest("Coluna inválida.");
    for (const s of current.filter((c) => kept.has(c.id))) await tx.issueStatus.update({ where: { id: s.id }, data: { name: `~${s.id}` } });
    for (const s of current.filter((c) => !kept.has(c.id))) {
      const target = moveTo[s.id];
      if (await tx.issue.count({ where: { statusId: s.id } })) {
        const next = current.find((c) => c.id === target && kept.has(c.id));
        if (!next) throw badRequest(`Escolha para onde vão as tarefas de "${s.name}".`);
        await tx.issue.updateMany({ where: { statusId: s.id }, data: { statusId: next.id } });
      }
      await tx.issueStatus.delete({ where: { id: s.id } });
    }
    for (const [position, s] of statuses.entries()) {
      const { id, ...data } = s;
      if (id) await tx.issueStatus.update({ where: { id }, data: { ...data, position } });
      else await tx.issueStatus.create({ data: { ...data, position, projectId: project.id } });
    }
    // Conclusão acompanha a categoria da coluna.
    await tx.issue.updateMany({ where: { projectId: project.id, resolvedAt: null, status: { category: "DONE" } }, data: { resolvedAt: new Date() } });
    await tx.issue.updateMany({ where: { projectId: project.id, resolvedAt: { not: null }, status: { category: { not: "DONE" } } }, data: { resolvedAt: null } });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "project.columns" } });
    await changed(tx, actor, project.id);
  });
});

route("PUT", "/projects/:ref/workflow", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const data = await parse(req, z.object({ restricted: z.boolean(), transitions: z.array(z.object({ fromId: z.string(), toId: z.string() })).max(225) }));
  const ids = new Set((await db.issueStatus.findMany({ where: { projectId: project.id } })).map((s) => s.id));
  if (data.transitions.some((t) => !ids.has(t.fromId) || !ids.has(t.toId))) throw badRequest("Transição inválida.");
  await db.$transaction(async (tx) => {
    const workflow = await tx.workflow.upsert({ where: { projectId: project.id }, create: { projectId: project.id, restricted: data.restricted }, update: { restricted: data.restricted } });
    await tx.workflowTransition.deleteMany({ where: { workflowId: workflow.id } });
    await tx.workflowTransition.createMany({ data: data.transitions.map((t) => ({ ...t, workflowId: workflow.id })), skipDuplicates: true });
    await changed(tx, actor, project.id);
  });
});

const componentSchema = z.object({ name: z.string().trim().min(1, "Informe um nome.").max(80), description: z.string().trim().max(500).default("") });
const versionSchema = componentSchema.extend({ releaseDate: z.iso.date().nullable().default(null), released: z.boolean().default(false) });

route("POST", "/projects/:ref/components", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.component.create({ data: { ...(await parse(req, componentSchema)), projectId: project.id } });
  await changed(db, actor, project.id);
});
route("PATCH", "/projects/:ref/components/:id", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.component.update({ where: { id: params.id, projectId: project.id }, data: await parse(req, componentSchema) });
  await changed(db, actor, project.id);
});
route("DELETE", "/projects/:ref/components/:id", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.component.delete({ where: { id: params.id, projectId: project.id } });
  await changed(db, actor, project.id);
});

const versionData = ({ released, releaseDate, ...v }: z.infer<typeof versionSchema>) => ({ ...v, releaseDate: releaseDate ? new Date(releaseDate) : null, releasedAt: released ? new Date() : null });
route("POST", "/projects/:ref/versions", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.projectVersion.create({ data: { ...versionData(await parse(req, versionSchema)), projectId: project.id } });
  await changed(db, actor, project.id);
});
route("PATCH", "/projects/:ref/versions/:id", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.projectVersion.update({ where: { id: params.id, projectId: project.id }, data: versionData(await parse(req, versionSchema)) });
  await changed(db, actor, project.id);
});
route("DELETE", "/projects/:ref/versions/:id", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.projectVersion.delete({ where: { id: params.id, projectId: project.id } });
  await changed(db, actor, project.id);
});

route("GET", "/projects/:ref/activity", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "view");
  const rows = await db.activityLog.findMany({
    where: { projectId: project.id, OR: [{ issueId: null }, { issue: { deletedAt: null } }] }, orderBy: { createdAt: "desc" }, take: 60,
    include: { actor: { select: { name: true, avatarColor: true } }, issue: { select: { number: true, title: true } } },
  });
  if (!rows) throw notFound();
  return rows.map((a) => ({ id: a.id, action: a.action, field: a.field, fromValue: a.fromValue, toValue: a.toValue, createdAt: a.createdAt, actor: a.actor, projectKey: project.key, issue: a.issue && { key: `${project.key}-${a.issue.number}`, title: a.issue.title } }));
});
