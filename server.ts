import "dotenv/config";
import { createServer } from "node:http";
import next from "next";
import { Client } from "pg";
import { WebSocketServer, type WebSocket } from "ws";
import { actorFromCookie, type Actor } from "@/server/auth";
import { db } from "@/server/db";
import { CHANNEL, type RealtimeEvent } from "@/server/events";
import { runDueJobs } from "@/server/jobs";

const port = Number(process.env.PORT || 3000);
const dev = process.env.NODE_ENV !== "production";

async function main() {
  const app = next({ dev, port });
  await app.prepare();
  const handle = app.getRequestHandler();
  const upgrade = app.getUpgradeHandler();

  const server = createServer((req, res) => {
    req.headers["x-trama-ip"] = req.socket.remoteAddress ?? "local";
    void handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const sockets = new Map<WebSocket, { actor: Actor; cookie: string }>();

  server.on("upgrade", async (req, socket, head) => {
    if (!req.url?.startsWith("/tempo-real")) return void upgrade(req, socket, head);
    const origin = req.headers.origin;
    const sameOrigin = origin && URL.canParse(origin) && new URL(origin).host === req.headers.host;
    const actor = sameOrigin ? await actorFromCookie(req.headers.cookie).catch(() => null) : null;
    if (!actor) return void socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
    wss.handleUpgrade(req, socket, head, (ws) => {
      sockets.set(ws, { actor, cookie: req.headers.cookie! });
      ws.on("close", () => sockets.delete(ws));
      ws.on("error", () => ws.terminate());
    });
  });

  // Ping e nova conferência da sessão: quem saiu ou perdeu acesso é desconectado.
  setInterval(async () => {
    for (const [ws, info] of sockets) {
      const actor = await actorFromCookie(info.cookie).catch(() => info.actor);
      if (!actor) ws.close(4401);
      else {
        info.actor = actor;
        ws.ping();
      }
    }
  }, 30_000).unref();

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

  async function listen() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    client.on("error", () => setTimeout(() => void listen().catch(console.error), 2000));
    client.on("notification", (m) => void deliver(JSON.parse(m.payload!)).catch(console.error));
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
  }
  await listen();

  const jobs = () => void runDueJobs().catch((e) => console.error("Falha nos avisos de prazo:", e));
  jobs();
  setInterval(jobs, Number(process.env.JOBS_INTERVAL_MS || 600_000)).unref();

  server.listen(port, () => console.log(`Trama em http://localhost:${port}`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
