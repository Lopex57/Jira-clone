import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { citedNumbers } from "@/lib/github";
import { db } from "../db";
import { badRequest, HttpError, notFound } from "../errors";
import { emit } from "../events";

export const newSecret = () => randomBytes(32).toString("hex");

const pushSchema = z.object({
  repository: z.object({ full_name: z.string() }),
  commits: z.array(z.object({ id: z.string().regex(/^[0-9a-f]{7,64}$/), message: z.string(), timestamp: z.string(), author: z.object({ name: z.string().nullish(), username: z.string().nullish() }) })).default([]),
});

function signed(body: string, secret: string, header: string | null) {
  const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Recebe o aviso do GitHub e liga cada commit às tarefas citadas na mensagem. Reenvios não duplicam. */
export async function receiveHook(repoId: string, body: string, headers: Headers) {
  const repo = await db.githubRepo.findFirst({ where: { id: repoId, project: { deletedAt: null } }, include: { project: true } });
  if (!repo) throw notFound();
  if (!signed(body, repo.secret, headers.get("x-hub-signature-256"))) throw new HttpError(401, "Assinatura inválida.");
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw badRequest("No GitHub, escolha o formato application/json.");
  }
  const push = pushSchema.parse(json);
  const { project } = repo;
  if (push.repository.full_name.toLowerCase() !== repo.fullName.toLowerCase()) throw badRequest(`Este endereço é do repositório ${repo.fullName}.`);

  const cited = headers.get("x-github-event") === "push" ? push.commits.flatMap((c) => citedNumbers(c.message, project.key).map((number) => ({ number, commit: c }))) : [];
  const issues = new Map((await db.issue.findMany({ where: { projectId: project.id, deletedAt: null, number: { in: cited.map((c) => c.number) } }, select: { id: true, number: true } })).map((i) => [i.number, i.id]));

  return db.$transaction(async (tx) => {
    await tx.githubRepo.update({ where: { id: repo.id }, data: { lastEventAt: new Date() } });
    const added = await tx.issueCommit.createManyAndReturn({
      skipDuplicates: true,
      data: cited.filter((c) => issues.has(c.number)).map(({ number, commit }) => ({
        issueId: issues.get(number)!, repoId: repo.id, sha: commit.id, message: commit.message.slice(0, 2000),
        author: (commit.author.name || commit.author.username || "Autor desconhecido").slice(0, 120),
        committedAt: Number.isNaN(Date.parse(commit.timestamp)) ? new Date() : new Date(commit.timestamp),
      })),
    });
    if (added.length) await tx.activityLog.createMany({ data: added.map((c) => ({ projectId: project.id, issueId: c.issueId, action: "commit.linked", fromValue: c.author, toValue: c.message.split("\n")[0].slice(0, 200) })) });
    for (const issueId of new Set(added.map((c) => c.issueId))) await emit(tx, { workspaceId: project.workspaceId, kind: "issue", projectId: project.id, issueId });
    await emit(tx, { workspaceId: project.workspaceId, kind: "project", projectId: project.id });
    return { linked: added.length };
  });
}
