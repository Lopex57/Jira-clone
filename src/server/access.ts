import { can, effectiveRole, type Permission, type RoleName } from "@/lib/permissions";
import type { Actor } from "./auth";
import { db, type Prisma } from "./db";
import { badRequest, forbidden, notFound } from "./errors";

/** Filtro que restringe qualquer consulta aos projetos visíveis para a pessoa. */
export const visibleProjects = (actor: Actor): Prisma.ProjectWhereInput => ({
  workspaceId: actor.workspaceId,
  deletedAt: null,
  ...(actor.role === "ADMIN" ? {} : { members: { some: { userId: actor.userId } } }),
});

export async function projectAccess(actor: Actor, idOrKey: string, permission: Permission) {
  const project = await db.project.findFirst({
    where: { workspaceId: actor.workspaceId, deletedAt: null, OR: [{ id: idOrKey }, { key: idOrKey.toUpperCase() }] },
    include: { members: { where: { userId: actor.userId } } },
  });
  const role = project && effectiveRole(actor.role, project.members[0]?.role as RoleName);
  if (!project || !role) throw notFound("Projeto não encontrado.");
  if (!can(role, permission)) throw forbidden();
  if (project.archivedAt && permission !== "view" && !permission.startsWith("project.")) {
    throw badRequest("Este projeto está arquivado. Reative-o para fazer alterações.");
  }
  return { project, role };
}

/** Aceita o id interno ou a chave visível (PROJ-12). */
export async function issueAccess(actor: Actor, idOrKey: string, permission: Permission) {
  const m = /^([A-Za-z][A-Za-z0-9]*)-(\d+)$/.exec(idOrKey);
  const issue = await db.issue.findFirst({
    where: {
      deletedAt: null,
      project: { workspaceId: actor.workspaceId, deletedAt: null, ...(m ? { key: m[1].toUpperCase() } : {}) },
      ...(m ? { number: Number(m[2]) } : { id: idOrKey }),
    },
  });
  if (!issue) throw notFound("Tarefa não encontrada.");
  const access = await projectAccess(actor, issue.projectId, permission).catch((e) => {
    throw e.status === 404 ? notFound("Tarefa não encontrada.") : e;
  });
  return { issue, ...access };
}

/** Pessoas que podem receber tarefas: participantes do projeto e administradores do espaço. */
export async function projectPeople(projectId: string, workspaceId: string) {
  const members = await db.workspaceMember.findMany({
    where: { workspaceId, OR: [{ role: "ADMIN" }, { user: { projectRoles: { some: { projectId } } } }] },
    include: { user: { include: { projectRoles: { where: { projectId } } } } },
    orderBy: { user: { name: "asc" } },
  });
  return members.map((m) => ({
    id: m.userId,
    name: m.user.name,
    avatarColor: m.user.avatarColor,
    jobTitle: m.user.jobTitle,
    role: effectiveRole(m.role, m.user.projectRoles[0]?.role)!,
    isMember: m.user.projectRoles.length > 0,
  }));
}
