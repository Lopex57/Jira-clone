import { z } from "zod";
import { repoName } from "@/lib/github";
import { projectAccess } from "../access";
import { db } from "../db";
import { appUrl } from "../env";
import { emit } from "../events";
import { hookRoute, parse, rateLimit, route } from "../http";
import { newSecret, receiveHook } from "../services/github";

// O segredo só sai para quem pode editar o projeto.
route("GET", "/projects/:ref/github", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const repos = await db.githubRepo.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" }, include: { _count: { select: { commits: true } } } });
  return repos.map((r) => ({ id: r.id, fullName: r.fullName, secret: r.secret, url: `${appUrl()}/api/github/${r.id}`, lastEventAt: r.lastEventAt, commits: r._count.commits }));
});

route("POST", "/projects/:ref/github", async ({ actor, params, req }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  const { repo } = await parse(req, z.object({ repo: z.string().max(200).transform(repoName).refine((r) => r !== null, "Use dono/nome ou o endereço do repositório no GitHub.") }));
  const row = await db.githubRepo.create({ data: { projectId: project.id, fullName: repo!, secret: newSecret() } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "project", projectId: project.id });
  return { id: row.id };
});

route("DELETE", "/projects/:ref/github/:id", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "project.edit");
  await db.githubRepo.delete({ where: { id: params.id, projectId: project.id } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "project", projectId: project.id });
});

hookRoute("POST", "/github/:id", async ({ params, req }) => {
  rateLimit(`gh:${params.id}`, 300);
  return receiveHook(params.id, await req.text(), req.headers);
});
