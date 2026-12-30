import { after } from "next/server";
import { z } from "zod";
import { addDays, diffDays, localDay } from "@/lib/dates";
import { projectAccess } from "../access";
import { db } from "../db";
import { badRequest, notFound } from "../errors";
import { onVercel } from "../env";
import { parse, route } from "../http";
import { runDueJobs } from "../jobs";
import { dashboard, projectReport, sprintReport } from "../services/reports";
import { quickSearch, searchIssues } from "../services/search";

route("GET", "/dashboard", async ({ actor, query }) => dashboard(actor, query.get("project"), Math.min(365, Math.max(7, Number(query.get("days")) || 30))));

route("GET", "/projects/:ref/reports", async ({ actor, params, query }) => {
  const day = z.iso.date();
  const to = day.parse(query.get("to") ?? localDay());
  const from = day.parse(query.get("from") ?? addDays(to, -59));
  if (from > to || diffDays(from, to) > 366) throw badRequest("Escolha um período de até um ano, com início antes do fim.");
  return projectReport(actor, params.ref, from, to);
});
route("GET", "/sprints/:id/report", async ({ actor, params }) => {
  const sprint = await db.sprint.findUnique({ where: { id: params.id } });
  if (!sprint) throw notFound("Sprint não encontrado.");
  await projectAccess(actor, sprint.projectId, "view");
  return sprintReport(sprint.id);
});

route("GET", "/search", async ({ actor, query }) => searchIssues(actor, (query.get("q") ?? "").slice(0, 4000), Math.max(0, Number(query.get("page")) || 0)));
route("GET", "/search/quick", async ({ actor, query }) => {
  const text = (query.get("q") ?? "").trim().slice(0, 200);
  return text.length < 2 ? { issues: [], projects: [] } : quickSearch(actor, text);
});

/**
 * Na Vercel não há processo ligado o tempo todo. A verificação de prazos roda depois da resposta
 * quando alguém consulta os avisos, no máximo a cada dez minutos por instância.
 */
let lastDueCheck = 0;
function checkDueDates() {
  if (!onVercel() || Date.now() - lastDueCheck < 600_000) return;
  lastDueCheck = Date.now();
  after(() => runDueJobs().catch((e) => console.error("Falha nos avisos de prazo:", e)));
}

route("GET", "/notifications", async ({ actor }) => {
  checkDueDates();
  return db.notification.findMany({ where: { userId: actor.userId }, orderBy: { createdAt: "desc" }, take: 60, select: { id: true, type: true, title: true, link: true, readAt: true, createdAt: true } });
});
route("POST", "/notifications/read", async ({ actor, req }) => {
  const { id } = await parse(req, z.object({ id: z.string().optional() }));
  await db.notification.updateMany({ where: { userId: actor.userId, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
});
