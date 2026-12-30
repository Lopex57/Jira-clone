import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { appUrl } from "./env";
import type { RoleName } from "@/lib/permissions";

export const COOKIE = "trama_sessao";
const SESSION_DAYS = 14;

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const hashPassword = (password: string) => bcrypt.hash(password, 12);

const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO7ZBJYt0m9Uu8wq3w1sKXe5v8Wm1p1uK";
/** Compara sempre um hash, exista ou não o usuário, para não revelar quais e-mails têm conta. */
export const checkPassword = (password: string, hash?: string) => bcrypt.compare(password, hash ?? DUMMY_HASH);

export async function createSession(userId: string, workspaceId: string, userAgent: string | null) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({
    data: { tokenHash: sha256(token), userId, workspaceId, expiresAt, userAgent: userAgent?.slice(0, 250) },
  });
  return { token, expiresAt };
}

export function sessionCookie(token: string, expiresAt: Date) {
  const secure = appUrl().startsWith("https://") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`;
}

export type Actor = {
  sessionId: string;
  userId: string;
  name: string;
  workspaceId: string;
  role: RoleName;
};

export function readCookie(header: string | null | undefined) {
  return header
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
}

export async function actorFromCookie(header: string | null | undefined): Promise<Actor | null> {
  const token = readCookie(header);
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: session.workspaceId, userId: session.userId } },
  });
  if (!member) return null;
  return {
    sessionId: session.id,
    userId: session.userId,
    name: session.user.name,
    workspaceId: session.workspaceId,
    role: member.role,
  };
}
