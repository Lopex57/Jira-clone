import { z } from "zod";
import { addDays, diffDays, localDay } from "@/lib/dates";
import { projectAccess } from "../access";
import { db } from "../db";
import { badRequest, notFound } from "../errors";
import { parse, route } from "../http";
import { dashboard, projectReport, sprintReport } from "../services/reports";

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
