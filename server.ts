import "dotenv/config";
import { createServer } from "node:http";
import next from "next";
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

  server.on("upgrade", (req, socket, head) => void upgrade(req, socket, head));

  const jobs = () => void runDueJobs().catch((e) => console.error("Falha nos avisos de prazo:", e));
  jobs();
  setInterval(jobs, Number(process.env.JOBS_INTERVAL_MS || 600_000)).unref();

  server.listen(port, () => console.log(`Trama em http://localhost:${port}`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
