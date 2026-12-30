import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { z } from "zod";
import { can } from "@/lib/permissions";
import { issueAccess, projectAccess, projectPeople } from "../access";
import { db } from "../db";
import { badRequest, forbidden, notFound } from "../errors";
import { emit } from "../events";
import { parse, route } from "../http";
import { sniff } from "../services/files";
import { addDependency, cardInclude, createIssue, createIssueSchema, deleteIssue, issueDetail, moveIssueSchema, toCard, updateIssue, updateIssueSchema } from "../services/issues";
import { issueLink, notify } from "../services/notifications";

route("GET", "/projects/:ref/issues", async ({ actor, params }) => {
  const { project } = await projectAccess(actor, params.ref, "view");
  return (await db.issue.findMany({ where: { projectId: project.id, deletedAt: null }, include: cardInclude, orderBy: [{ rank: "asc" }, { number: "asc" }] })).map(toCard);
});
route("POST", "/projects/:ref/issues", async ({ actor, params, req }) => createIssue(actor, params.ref, await parse(req, createIssueSchema)));
route("GET", "/issues/:ref", async ({ actor, params }) => issueDetail(actor, params.ref));
route("PATCH", "/issues/:ref", async ({ actor, params, req }) => updateIssue(actor, params.ref, await parse(req, updateIssueSchema)));
route("DELETE", "/issues/:ref", async ({ actor, params }) => deleteIssue(actor, params.ref));
route("POST", "/issues/:ref/move", async ({ actor, params, req }) => {
  const { aboveId, belowId, ...patch } = await parse(req, moveIssueSchema);
  return updateIssue(actor, params.ref, patch, aboveId || belowId ? { aboveId, belowId } : undefined);
});

route("POST", "/issues/:ref/dependencies", async ({ actor, params, req }) => {
  const { blocker } = await parse(req, z.object({ blocker: z.string().trim().min(1, "Informe a tarefa que bloqueia esta.").max(40) }));
  await addDependency(actor, params.ref, blocker);
});
route("DELETE", "/issues/:ref/dependencies/:blockerId", async ({ actor, params }) => {
  const { issue, project } = await issueAccess(actor, params.ref, "issue.edit");
  await db.issueDependency.deleteMany({ where: { blockedId: issue.id, blockerId: params.blockerId } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
});

const commentSchema = z.object({ body: z.string().trim().min(1, "Escreva algo antes de comentar.").max(10_000) });

route("POST", "/issues/:ref/comments", async ({ actor, params, req }) => {
  const { issue, project } = await issueAccess(actor, params.ref, "comment.create");
  const { body } = await parse(req, commentSchema);
  const mentioned = (await projectPeople(project.id, actor.workspaceId)).filter((p) => body.includes(`@${p.name}`));
  await db.$transaction(async (tx) => {
    await tx.comment.create({ data: { issueId: issue.id, authorId: actor.userId, body } });
    await tx.activityLog.create({ data: { projectId: project.id, issueId: issue.id, actorId: actor.userId, action: "comment.created" } });
    await notify(tx, mentioned.map((p) => p.id), { workspaceId: actor.workspaceId, projectId: project.id, issueId: issue.id, type: "mention", title: `${actor.name} mencionou você em ${project.key}-${issue.number}: ${issue.title}`, link: issueLink(project.key, issue.number) }, actor.userId);
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
  });
});

async function ownComment(actor: Parameters<typeof issueAccess>[0], id: string) {
  const comment = await db.comment.findUnique({ where: { id } });
  if (!comment) throw notFound("Comentário não encontrado.");
  const access = await issueAccess(actor, comment.issueId, "comment.create");
  if (comment.authorId !== actor.userId) throw forbidden("Você só pode alterar os próprios comentários.");
  return access;
}
route("PATCH", "/comments/:id", async ({ actor, params, req }) => {
  const { issue, project } = await ownComment(actor, params.id);
  await db.comment.update({ where: { id: params.id }, data: await parse(req, commentSchema) });
  await emit(db, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
});
route("DELETE", "/comments/:id", async ({ actor, params }) => {
  const { issue, project } = await ownComment(actor, params.id);
  await db.comment.delete({ where: { id: params.id } });
  await db.activityLog.create({ data: { projectId: project.id, issueId: issue.id, actorId: actor.userId, action: "comment.deleted" } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
});

const MAX_SIZE = 10 * 1024 * 1024;
const uploadDir = () => resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || "./uploads");

route("POST", "/issues/:ref/attachments", async ({ actor, params, req }) => {
  const { issue, project } = await issueAccess(actor, params.ref, "issue.edit");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_SIZE + 10_000) throw badRequest("O arquivo passa do limite de 10 MB.");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.size) throw badRequest("Escolha um arquivo.");
  if (file.size > MAX_SIZE) throw badRequest("O arquivo passa do limite de 10 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = sniff(bytes, file.name);
  if (!mimeType) throw badRequest("Formato não aceito. Envie imagem, PDF, documento do Office, ZIP ou texto.");
  const storageKey = randomUUID();
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(join(uploadDir(), storageKey), bytes);
  const fileName = file.name.replace(/[\\/\r\n"\0]/g, "_").slice(-200);
  await db.$transaction(async (tx) => {
    await tx.attachment.create({ data: { issueId: issue.id, uploaderId: actor.userId, fileName, mimeType, size: file.size, storageKey } });
    await tx.activityLog.create({ data: { projectId: project.id, issueId: issue.id, actorId: actor.userId, action: "attachment.created", toValue: fileName } });
    await emit(tx, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: issue.id });
  });
});
route("GET", "/attachments/:id", async ({ actor, params }) => {
  const file = await db.attachment.findUnique({ where: { id: params.id } });
  if (!file) throw notFound("Anexo não encontrado.");
  await issueAccess(actor, file.issueId, "view");
  const disposition = file.mimeType.startsWith("image/") ? "inline" : "attachment";
  const body = await readFile(join(uploadDir(), file.storageKey)).catch(() => {
    throw notFound("O arquivo não está mais no servidor.");
  });
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": file.mimeType, "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" },
  });
});
route("DELETE", "/attachments/:id", async ({ actor, params }) => {
  const file = await db.attachment.findUnique({ where: { id: params.id } });
  if (!file) throw notFound("Anexo não encontrado.");
  const { project, role } = await issueAccess(actor, file.issueId, "issue.edit");
  if (file.uploaderId !== actor.userId && !can(role, "project.edit")) throw forbidden();
  await db.attachment.delete({ where: { id: file.id } });
  await unlink(join(uploadDir(), file.storageKey)).catch(() => {});
  await db.activityLog.create({ data: { projectId: project.id, issueId: file.issueId, actorId: actor.userId, action: "attachment.deleted", fromValue: file.fileName } });
  await emit(db, { workspaceId: actor.workspaceId, kind: "issue", projectId: project.id, issueId: file.issueId });
});
