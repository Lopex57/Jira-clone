import { projectAccess } from "../access";
import { db } from "../db";
import { emit } from "../events";
import { parse, route } from "../http";
import { automationSchema } from "../services/automations";
import { completeSchema, completeSprint, createSprint, deleteSprint, sprintSchema, startSchema, startSprint, updateSprint } from "../services/sprints";

route("POST", "/projects/:ref/sprints", async ({ actor, params, req }) => createSprint(actor, params.ref, await parse(req, sprintSchema)));
route("PATCH", "/sprints/:id", async ({ actor, params, req }) => updateSprint(actor, params.id, await parse(req, sprintSchema)));
route("DELETE", "/sprints/:id", async ({ actor, params }) => deleteSprint(actor, params.id));
route("POST", "/sprints/:id/start", async ({ actor, params, req }) => startSprint(actor, params.id, await parse(req, startSchema)));
route("POST", "/sprints/:id/complete", async ({ actor, params, req }) => completeSprint(actor, params.id, (await parse(req, completeSchema)).destination));

route("GET", "/projects/:ref/automations", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "view");
  return db.automation.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" }, include: { executions: { orderBy: { createdAt: "desc" }, take: 20 } } });
});
route("POST", "/projects/:ref/automations", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.automation.create({ data: { ...(await parse(req, automationSchema)), projectId: project.id } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "project", projectId: project.id });
});
route("PUT", "/projects/:ref/automations/:id", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.automation.update({ where: { id: params.id, projectId: project.id }, data: await parse(req, automationSchema) });
});
route("DELETE", "/projects/:ref/automations/:id", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.automation.delete({ where: { id: params.id, projectId: project.id } });
});
