import { z } from "zod";
import { can } from "@/lib/permissions";
import { checkPassword, createSession, hashPassword, newToken, sessionCookie, sha256 } from "../auth";
import { db } from "../db";
import { appUrl } from "../env";
import { badRequest, HttpError, notFound } from "../errors";
import { clientIp, parse, publicRoute, rateLimit, route } from "../http";
import { mailReady, sendMail } from "../mail";

const AVATARS = ["#7A3B5E", "#2F6F73", "#A65A1F", "#4B5AA3", "#6B7A1E", "#9C3D3D", "#3F7D55", "#6A4C93"];
const email = z.email("Informe um e-mail válido.").trim().toLowerCase().max(200);
const password = z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72, "Use no máximo 72 caracteres.");
const name = z.string().trim().min(2, "Informe seu nome.").max(80);
const limit = (req: Request, action: string) => rateLimit(`${action}:${clientIp(req)}`, Number(process.env.AUTH_RATE_LIMIT || 15));

async function signIn(req: Request, userId: string, workspaceId: string) {
  const { token, expiresAt } = await createSession(userId, workspaceId, req.headers.get("user-agent"));
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token, expiresAt) } });
}

publicRoute("POST", "/auth/register", async ({ req }) => {
  limit(req, "register");
  const data = await parse(req, z.object({ name, email, password, jobTitle: z.string().trim().max(80).optional(), workspace: z.string().trim().max(80).optional() }));
  const existing = await db.user.findUnique({ where: { email: data.email }, include: { memberships: { orderBy: { createdAt: "asc" }, take: 1 } } });
  // Conta liberada pelo administrador do banco (ver a migração libera_primeira_conta): escolhe outra senha uma única vez.
  const released = existing?.memberships[0] && (await db.passwordReset.updateMany({ where: { tokenHash: `cadastro:${existing.id}`, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } })).count === 1;
  if (existing && !released) throw badRequest("Já existe uma conta com esse e-mail. Entre ou recupere a senha.");
  const passwordHash = await hashPassword(data.password);
  if (existing) {
    await db.$transaction([db.user.update({ where: { id: existing.id }, data: { passwordHash } }), db.session.deleteMany({ where: { userId: existing.id } })]);
    return signIn(req, existing.id, existing.memberships[0].workspaceId);
  }
  const { user, workspace } = await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { name: data.name, email: data.email, passwordHash, jobTitle: data.jobTitle || null, avatarColor: AVATARS[data.name.length % AVATARS.length] } });
    const workspace = await tx.workspace.create({ data: { name: data.workspace || `Espaço de ${data.name.split(" ")[0]}`, members: { create: { userId: user.id, role: "ADMIN" } } } });
    return { user, workspace };
  });
  return signIn(req, user.id, workspace.id);
});

publicRoute("POST", "/auth/login", async ({ req }) => {
  limit(req, "login");
  const data = await parse(req, z.object({ email, password: z.string().max(200) }));
  const user = await db.user.findUnique({ where: { email: data.email }, include: { memberships: { orderBy: { createdAt: "asc" } } } });
  if (!(await checkPassword(data.password, user?.passwordHash)) || !user) throw new HttpError(401, "E-mail ou senha incorretos.");
  if (!user.memberships[0]) throw new HttpError(403, "Sua conta não participa de nenhum espaço. Peça um convite.");
  return signIn(req, user.id, user.memberships[0].workspaceId);
});

route("POST", "/auth/logout", async ({ actor }) => {
  await db.session.deleteMany({ where: { id: actor.sessionId } });
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", new Date(0)) } });
});

publicRoute("POST", "/auth/forgot", async ({ req }) => {
  limit(req, "forgot");
  const data = await parse(req, z.object({ email }));
  const emailed = await mailReady();
  const user = await db.user.findUnique({ where: { email: data.email } });
  if (user) {
    const token = newToken();
    await db.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3_600_000) } });
    await sendMail(user.email, "Redefinir sua senha no Trama", `Abra o endereço abaixo em até uma hora para criar uma nova senha:\n${appUrl()}/redefinir?token=${token}`);
  }
  // A resposta não depende de a conta existir, para não revelar quem tem cadastro.
  return { ok: true, emailed };
});

publicRoute("POST", "/auth/reset", async ({ req }) => {
  limit(req, "reset");
  const data = await parse(req, z.object({ token: z.string().max(100), password }));
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: sha256(data.token) } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) throw badRequest("Este link expirou ou já foi usado. Peça outro.");
  const passwordHash = await hashPassword(data.password);
  await db.$transaction([
    db.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
    db.passwordReset.updateMany({ where: { userId: reset.userId, usedAt: null }, data: { usedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: reset.userId } }),
  ]);
});

const findInvite = async (token: string) => {
  const invite = await db.invite.findUnique({ where: { tokenHash: sha256(token) }, include: { workspace: true } });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) throw badRequest("Este convite expirou ou já foi usado.");
  return invite;
};

publicRoute("GET", "/auth/invite/:token", async ({ params, req }) => {
  limit(req, "invite");
  const invite = await findInvite(params.token);
  return { email: invite.email, workspace: invite.workspace.name, hasAccount: !!(await db.user.findUnique({ where: { email: invite.email } })) };
});

publicRoute("POST", "/auth/invite/:token", async ({ params, req }) => {
  limit(req, "invite");
  const invite = await findInvite(params.token);
  const data = await parse(req, z.object({ name: z.string().trim().max(80).optional(), password }));
  let user = await db.user.findUnique({ where: { email: invite.email } });
  if (user && !(await checkPassword(data.password, user.passwordHash))) throw new HttpError(401, "Senha incorreta para a conta existente.");
  const passwordHash = user ? "" : await hashPassword(data.password);
  const userName = user ? "" : name.parse(data.name);
  const userId = await db.$transaction(async (tx) => {
    user ??= await tx.user.create({ data: { name: userName, email: invite.email, passwordHash, avatarColor: AVATARS[userName.length % AVATARS.length] } });
    const key = { workspaceId: invite.workspaceId, userId: user.id };
    await tx.workspaceMember.upsert({ where: { workspaceId_userId: key }, create: { ...key, role: invite.role }, update: {} });
    await tx.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    return user.id;
  });
  return signIn(req, userId, invite.workspaceId);
});

route("GET", "/me", async ({ actor }) => {
  const [user, memberships, unread] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: actor.userId } }),
    db.workspaceMember.findMany({ where: { userId: actor.userId }, include: { workspace: true } }),
    db.notification.count({ where: { userId: actor.userId, readAt: null } }),
  ]);
  return {
    id: user.id, name: user.name, email: user.email, avatarColor: user.avatarColor, jobTitle: user.jobTitle, prefs: user.prefs as Record<string, unknown>,
    role: actor.role, workspaceId: actor.workspaceId, unread,
    workspaces: memberships.map((m) => ({ id: m.workspaceId, name: m.workspace.name })),
    canCreateProject: can(actor.role, "project.create"), canAdminUsers: can(actor.role, "users.admin"),
  };
});

route("PATCH", "/me", async ({ actor, req }) => {
  const data = await parse(req, z.object({
    name: name.optional(), jobTitle: z.string().trim().max(80).nullable().optional(), avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    prefs: z.object({ widgets: z.array(z.string().max(30)).max(20).optional() }).optional(),
    currentPassword: z.string().max(200).optional(), newPassword: password.optional(),
  }));
  const { currentPassword, newPassword, ...rest } = data;
  let passwordHash: string | undefined;
  if (newPassword) {
    const user = await db.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!(await checkPassword(currentPassword ?? "", user.passwordHash))) throw badRequest("A senha atual está incorreta.");
    passwordHash = await hashPassword(newPassword);
    await db.session.deleteMany({ where: { userId: actor.userId, id: { not: actor.sessionId } } });
  }
  await db.user.update({ where: { id: actor.userId }, data: { ...rest, passwordHash } });
});

route("POST", "/me/workspace", async ({ actor, req }) => {
  const { workspaceId } = await parse(req, z.object({ workspaceId: z.string() }));
  const member = await db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId: actor.userId } } });
  if (!member) throw notFound("Espaço não encontrado.");
  await db.session.update({ where: { id: actor.sessionId }, data: { workspaceId } });
});

route("GET", "/me/sessions", async ({ actor }) =>
  (await db.session.findMany({ where: { userId: actor.userId, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } })).map((s) => ({
    id: s.id, userAgent: s.userAgent, createdAt: s.createdAt, current: s.id === actor.sessionId,
  })),
);
route("DELETE", "/me/sessions/:id", async ({ actor, params }) => void (await db.session.deleteMany({ where: { id: params.id, userId: actor.userId } })));
