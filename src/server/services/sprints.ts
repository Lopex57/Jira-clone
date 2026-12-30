import { z } from "zod";
import { fromDay } from "@/lib/dates";
import type { Actor } from "../auth";
import { projectAccess, projectPeople } from "../access";
import { db, type Tx } from "../db";
import { badRequest, notFound } from "../errors";
import { emit } from "../events";
import { runAutomations } from "./automations";
import { trackSprint } from "./issues";
import { notify } from "./notifications";

const base = z.object({
  name: z.string().trim().min(1, "Dê um nome ao sprint.").max(80),
  goal: z.string().trim().max(500),
  startDate: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
});
const ordered = (s: { startDate?: string | null; endDate?: string | null }) => !s.startDate || !s.endDate || s.startDate <= s.endDate;
const orderMessage = { message: "O término precisa ser depois do início." };
export const sprintSchema = base.partial().refine(ordered, orderMessage);
export const startSchema = base.extend({ startDate: z.iso.date(), endDate: z.iso.date() }).refine(ordered, orderMessage);
/** Destino das tarefas abertas: "backlog", "new" (cria o próximo) ou o id de um sprint planejado. */
export const completeSchema = z.object({ destination: z.string().min(1) });

const dates = (s: { startDate?: string | null; endDate?: string | null }) => ({
  ...(s.startDate !== undefined && { startDate: s.startDate ? fromDay(s.startDate) : null }),
  ...(s.endDate !== undefined && { endDate: s.endDate ? fromDay(s.endDate) : null }),
});

async function sprintAccess(actor: Actor, id: string) {
  const sprint = await db.sprint.findUnique({ where: { id } });
  if (!sprint) throw notFound("Sprint não encontrado.");
  const { project } = await projectAccess(actor, sprint.projectId, "sprint.manage");
  return { sprint, project };
}
const announce = (tx: Tx, actor: Actor, projectId: string) => emit(tx, { workspaceId: actor.workspaceId, kind: "sprint", projectId });
const nextName = async (tx: Tx, project: { id: string; key: string }) => `${project.key} Sprint ${(await tx.sprint.count({ where: { projectId: project.id } })) + 1}`;

export async function createSprint(actor: Actor, ref: string, input: z.infer<typeof sprintSchema>) {
  const { project } = await projectAccess(actor, ref, "sprint.manage");
  return db.$transaction(async (tx) => {
    const sprint = await tx.sprint.create({
      data: { projectId: project.id, name: input.name ?? (await nextName(tx, project)), goal: input.goal ?? "", ...dates(input) },
    });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "sprint.created", toValue: sprint.name } });
    await announce(tx, actor, project.id);
    return { id: sprint.id };
  });
}

export async function updateSprint(actor: Actor, id: string, input: z.infer<typeof sprintSchema>) {
  const { sprint, project } = await sprintAccess(actor, id);
  if (sprint.state === "COMPLETED") throw badRequest("Sprints concluídos não podem ser editados.");
  await db.$transaction(async (tx) => {
    await tx.sprint.update({ where: { id }, data: { name: input.name, goal: input.goal, ...dates(input) } });
    await announce(tx, actor, project.id);
  });
}

export async function deleteSprint(actor: Actor, id: string) {
  const { sprint, project } = await sprintAccess(actor, id);
  if (sprint.state !== "PLANNED") throw badRequest("Só é possível excluir sprints planejados.");
  await db.$transaction(async (tx) => {
    await tx.issue.updateMany({ where: { sprintId: id }, data: { sprintId: null } });
    await tx.sprint.delete({ where: { id } });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "sprint.deleted", fromValue: sprint.name } });
    await announce(tx, actor, project.id);
  });
}

const sumPoints = (issues: { storyPoints: number | null }[]) => issues.reduce((t, i) => t + (i.storyPoints ?? 0), 0);

export async function startSprint(actor: Actor, id: string, input: z.infer<typeof startSchema>) {
  const { sprint, project } = await sprintAccess(actor, id);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${project.id} FOR UPDATE`;
    const current = await tx.sprint.findUniqueOrThrow({ where: { id } });
    if (current.state !== "PLANNED") throw badRequest("Este sprint já foi iniciado.");
    if (await tx.sprint.count({ where: { projectId: project.id, state: "ACTIVE" } })) throw badRequest("Conclua o sprint ativo antes de iniciar outro.");
    const issues = await tx.issue.findMany({ where: { sprintId: id, deletedAt: null } });
    if (!issues.length) throw badRequest("Inclua pelo menos uma tarefa antes de iniciar o sprint.");
    await tx.sprint.update({
      where: { id },
      data: { name: input.name, goal: input.goal, ...dates(input), state: "ACTIVE", startedAt: new Date(), committedPoints: sumPoints(issues) },
    });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "sprint.started", toValue: input.name } });
    const people = (await projectPeople(project.id, actor.workspaceId)).filter((p) => p.isMember);
    await notify(tx, people.map((p) => p.id), { workspaceId: actor.workspaceId, projectId: project.id, type: "sprint", title: `${input.name} começou em ${project.name}`, link: `/p/${project.key}/quadro` }, actor.userId);
    await announce(tx, actor, project.id);
  });
  await runAutomations([{ trigger: "SPRINT_STARTED", projectId: project.id, sprintName: input.name ?? sprint.name }]);
}

export async function completeSprint(actor: Actor, id: string, destination: string) {
  const { project } = await sprintAccess(actor, id);
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Sprint" WHERE id = ${id} FOR UPDATE`;
    const sprint = await tx.sprint.findUniqueOrThrow({ where: { id } });
    if (sprint.state !== "ACTIVE") throw badRequest("Só um sprint ativo pode ser concluído.");
    let targetId: string | null = null;
    if (destination === "new") {
      targetId = (await tx.sprint.create({ data: { projectId: project.id, name: await nextName(tx, project) } })).id;
    } else if (destination !== "backlog") {
      const target = await tx.sprint.findFirst({ where: { id: destination, projectId: project.id, state: "PLANNED" } });
      if (!target) throw badRequest("Escolha um sprint planejado como destino.");
      targetId = target.id;
    }
    const issues = await tx.issue.findMany({ where: { sprintId: id, deletedAt: null }, include: { status: true } });
    const done = issues.filter((i) => i.status.category === "DONE");
    const openParents = new Set(issues.filter((i) => i.type !== "SUBTASK" && i.status.category !== "DONE").map((i) => i.id));
    // Subtarefas seguem a tarefa principal, para a família não ficar dividida entre sprints.
    const moving = issues.filter((i) => openParents.has(i.parentId ?? i.id));
    for (const issue of moving) await trackSprint(tx, issue.id, id, targetId);
    await tx.issue.updateMany({ where: { id: { in: moving.map((i) => i.id) } }, data: { sprintId: targetId } });
    await tx.sprint.update({ where: { id }, data: { state: "COMPLETED", completedAt: new Date(), completedPoints: sumPoints(done) } });
    await tx.activityLog.create({ data: { projectId: project.id, actorId: actor.userId, action: "sprint.completed", toValue: sprint.name } });
    const people = (await projectPeople(project.id, actor.workspaceId)).filter((p) => p.isMember);
    await notify(tx, people.map((p) => p.id), { workspaceId: actor.workspaceId, projectId: project.id, type: "sprint", title: `${sprint.name} foi concluído com ${sumPoints(done)} pontos`, link: `/p/${project.key}/relatorios?sprint=${id}` }, actor.userId);
    await announce(tx, actor, project.id);
    return { name: sprint.name, done: done.length, moved: moving.length };
  });
  await runAutomations([{ trigger: "SPRINT_COMPLETED", projectId: project.id, sprintName: result.name }]);
  return result;
}
