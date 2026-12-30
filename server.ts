import "dotenv/config";
import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";
import { runDueJobs } from "@/server/jobs";
import { addSocket, authorizeSocket } from "@/server/realtime";

const port = Number(process.env.PORT || 3000);
const dev = process.env.NODE_ENV !== "production";

/** Servidor para computador ou contêiner. A Vercel não usa este arquivo. */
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
  server.on("upgrade", async (req, socket, head) => {
    if (!req.url?.startsWith("/tempo-real")) return void upgrade(req, socket, head);
    const { cookie, origin, host } = req.headers;
    const actor = await authorizeSocket(origin, host, cookie);
    if (!actor || !cookie) return void socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
    wss.handleUpgrade(req, socket, head, (ws) => void addSocket(ws, actor, cookie));
  });

  const jobs = () => void runDueJobs().catch((e) => console.error("Falha nos avisos de prazo:", e));
  jobs();
  setInterval(jobs, Number(process.env.JOBS_INTERVAL_MS || 600_000)).unref();

  server.listen(port, () => console.log(`Trama em http://localhost:${port}`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
