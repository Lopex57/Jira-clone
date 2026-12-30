import { z } from "zod";
import { can } from "@/lib/permissions";
import { newToken, sha256, type Actor } from "../auth";
import { db } from "../db";
import { badRequest, forbidden } from "../errors";
import { parse, route } from "../http";
import { sendMail } from "../mail";

const role = z.enum(["ADMIN", "MANAGER", "MEMBER", "VIEWER"]);
const requireAdmin = (actor: Actor) => {
  if (!can(actor.role, "users.admin")) throw forbidden();
};

route("GET", "/people", async ({ actor }) =>
  (await db.workspaceMember.findMany({ where: { workspaceId: actor.workspaceId }, include: { user: true }, orderBy: { user: { name: "asc" } } })).map((m) => ({
    id: m.userId, name: m.user.name, email: m.user.email, avatarColor: m.user.avatarColor, jobTitle: m.user.jobTitle, role: m.role,
  })),
);

route("POST", "/people/invites", async ({ actor, req }) => {
  requireAdmin(actor);
  const data = await parse(req, z.object({ email: z.email("Informe um e-mail válido.").trim().toLowerCase(), role }));
  if (await db.workspaceMember.count({ where: { workspaceId: actor.workspaceId, user: { email: data.email } } })) throw badRequest("Essa pessoa já participa do espaço.");
  const token = newToken();
  await db.invite.create({ data: { ...data, workspaceId: actor.workspaceId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * 86_400_000) } });
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/convite?token=${token}`;
  await sendMail(data.email, `${actor.name} convidou você para o Trama`, `Aceite o convite em até sete dias:\n${link}`);
  return { link };
});

/** O espaço nunca pode ficar sem administrador. */
async function protectLastAdmin(actor: Actor, userId: string) {
  const others = await db.workspaceMember.count({ where: { workspaceId: actor.workspaceId, role: "ADMIN", userId: { not: userId } } });
  if (!others) throw badRequest("O espaço precisa de pelo menos um administrador.");
}

route("PATCH", "/people/:id", async ({ actor, params, req }) => {
  requireAdmin(actor);
  const data = await parse(req, z.object({ role }));
  if (data.role !== "ADMIN") await protectLastAdmin(actor, params.id);
  await db.workspaceMember.update({ where: { workspaceId_userId: { workspaceId: actor.workspaceId, userId: params.id } }, data });
});

route("DELETE", "/people/:id", async ({ actor, params }) => {
  requireAdmin(actor);
  await protectLastAdmin(actor, params.id);
  const project = { workspaceId: actor.workspaceId };
  await db.$transaction([
    db.projectMember.deleteMany({ where: { userId: params.id, project } }),
    db.issue.updateMany({ where: { assigneeId: params.id, project }, data: { assigneeId: null } }),
    db.project.updateMany({ where: { leadId: params.id, ...project }, data: { leadId: null } }),
    db.session.deleteMany({ where: { userId: params.id, workspaceId: actor.workspaceId } }),
    db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId: actor.workspaceId, userId: params.id } } }),
  ]);
});
