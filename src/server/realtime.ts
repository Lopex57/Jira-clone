import { Client } from "pg";
import type { WebSocket } from "ws";
import { actorFromCookie, type Actor } from "./auth";
import { db } from "./db";
import { CHANNEL, type RealtimeEvent } from "./events";

/**
 * Entrega dos avisos em tempo real. Usado pelo server.ts (computador) e por
 * app/conexao (Vercel). A conexão de escuta só existe enquanto há alguém conectado.
 */
const sockets = new Map<WebSocket, { actor: Actor; cookie: string }>();
let listener: Promise<Client> | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

/** Só aceita conexões abertas pelo próprio site, com sessão válida. */
export async function authorizeSocket(origin: string | null | undefined, host: string | null | undefined, cookie: string | null | undefined) {
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return null;
  return actorFromCookie(cookie).catch(() => null);
}

function listen() {
  listener ??= (async () => {
    // LISTEN precisa de uma conexão direta; endereços com pool não entregam avisos.
    const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
    const lost = () => {
      listener = null;
      if (sockets.size) setTimeout(() => void listen().catch(console.error), 2000);
    };
    client.on("error", lost);
    client.on("notification", (m) => void deliver(JSON.parse(m.payload!)).catch(console.error));
    try {
      await client.connect();
      await client.query(`LISTEN ${CHANNEL}`);
    } catch (error) {
      lost();
      throw error;
    }
    return client;
  })();
  return listener;
}

async function stop() {
  clearInterval(timer);
  timer = undefined;
  const current = listener;
  listener = null;
  const client = await current?.catch(() => null);
  client?.removeAllListeners("error");
  client?.on("error", () => {});
  await client?.end().catch(() => {});
}

/** Sessão encerrada ou acesso retirado desconecta em até 30 segundos. */
async function recheck() {
  for (const [ws, info] of sockets) {
    const actor = await actorFromCookie(info.cookie).catch(() => info.actor);
    if (!actor) ws.close(4401);
    else {
      info.actor = actor;
      ws.ping();
    }
  }
}

export async function addSocket(ws: WebSocket, actor: Actor, cookie: string) {
  sockets.set(ws, { actor, cookie });
  timer ??= setInterval(() => void recheck(), 30_000);
  ws.on("error", () => ws.terminate());
  ws.on("close", () => {
    sockets.delete(ws);
    if (!sockets.size) void stop();
  });
  await listen().catch((error) => {
    console.error("Tempo real indisponível:", error);
    ws.close(1011);
  });
}

async function deliver(event: RealtimeEvent) {
  let allowed: Set<string> | null = null;
  if (event.userIds) allowed = new Set(event.userIds);
  else if (event.projectId) {
    const members = await db.projectMember.findMany({ where: { projectId: event.projectId }, select: { userId: true } });
    allowed = new Set(members.map((m) => m.userId));
  }
  const { workspaceId, userIds: _ids, ...payload } = event;
  for (const [ws, { actor }] of sockets) {
    if (actor.workspaceId !== workspaceId) continue;
    if (allowed && !allowed.has(actor.userId) && !(actor.role === "ADMIN" && !event.userIds)) continue;
    ws.send(JSON.stringify(payload));
  }
}
