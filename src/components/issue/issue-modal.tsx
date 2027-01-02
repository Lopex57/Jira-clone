"use client";
import * as D from "@radix-ui/react-dialog";
import { Download, Ellipsis, GitCommitHorizontal, Link2, Paperclip, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar, Button, Confirm, Empty, IconButton, Segments, Skeleton } from "@/components/ui/kit";
import { PriorityIcon, shapesOf, StatusChip, StatusLine, TypeIcon, Weave } from "@/components/ui/marks";
import { Menu } from "@/components/ui/menu";
import { useAction, useIssue, useIssues, useMe, useProject } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { PRIORITIES, PRIORITY_LABEL, TYPE_LABEL } from "@/lib/labels";
import { can } from "@/lib/permissions";
import type { IssueDetail, ProjectDetail } from "@/lib/types";
import { ActivityList } from "./activity";
import { Comments } from "./comments";
import { CheckList, LabelInput } from "./fields";
import { RichEditor } from "./rich-editor";

export function IssueModal() {
  const { openKey, open } = useIssueParam();
  const { data: issue, error } = useIssue(openKey);
  const { data: project } = useProject(issue?.projectKey);
  return (
    <D.Root open={!!openKey} onOpenChange={(v) => !v && open(null)}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-[#06100f]/50" />
        <D.Content aria-describedby="" className="fixed inset-x-0 top-0 z-40 mx-auto outline-none flex h-dvh w-full max-w-6xl flex-col overflow-hidden bg-sheet shadow-2xl sm:top-[4vh] sm:h-[92vh] sm:w-[calc(100vw-32px)] sm:rounded-3xl">
          {error ? <><D.Title className="sr-only">Tarefa indisponível</D.Title><Empty title="Tarefa indisponível" text={error.message} action={<Button onClick={() => open(null)}>Fechar</Button>} /></>
            : issue && project ? <Detail key={issue.id} issue={issue} project={project} />
            : <div className="space-y-4 p-6"><D.Title className="sr-only">Carregando tarefa</D.Title><Skeleton className="h-6 w-40" /><Skeleton className="h-9 w-2/3" /><Skeleton className="h-64" /></div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <label className="grid min-h-11 grid-cols-[104px_1fr] items-center gap-2"><span className="text-soft">{label}</span>{children}</label>;
const inline = "field pl-2.5! border-transparent! bg-transparent! hover:bg-card! disabled:opacity-100";

function Detail({ issue, project }: { issue: IssueDetail; project: ProjectDetail }) {
  const { open } = useIssueParam();
  const { data: siblings } = useIssues(project.key);
  const { data: me } = useMe();
  const editable = can(issue.role, "issue.edit") && !issue.archived;
  const save = useAction((patch: object) => api("PATCH", `/issues/${issue.id}`, patch));
  const remove = useAction(() => api("DELETE", `/issues/${issue.id}`), { success: `${issue.key} excluída`, onSuccess: () => open(null) });
  const [confirming, setConfirming] = useState(false);
  const [tab, setTab] = useState<"comentarios" | "historico">("comentarios");
  const status = project.statuses.find((s) => s.id === issue.statusId)!;
  const allowed = project.workflow.restricted ? project.statuses.filter((s) => s.id === issue.statusId || project.workflow.transitions.some((t) => t.fromId === issue.statusId && t.toId === s.id)) : project.statuses;
  const picker = (value: string | null, field: string, options: [string, string][], empty?: string) => (
    <select className={inline} disabled={!editable} value={value ?? ""} onChange={(e) => save.mutate({ [field]: e.target.value || null })}>{empty !== undefined && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  );
  const person = (id: string | null) => project.people.find((p) => p.id === id);
  const sprintOptions = project.sprints.filter((s) => s.state !== "COMPLETED" || s.id === issue.sprintId);
  return (
    <>
      <header className="flex items-center gap-2 px-4 pt-3 pb-1 sm:pl-7">
        <nav aria-label="Localização" className="flex min-w-0 items-center gap-1.5 text-soft">
          <span className="hidden truncate sm:inline">{issue.projectName}</span><span className="hidden sm:inline">/</span>
          {issue.parent && <><button type="button" className="truncate hover:underline" onClick={() => open(issue.parent!.key)}>{issue.parent.key}</button><span>/</span></>}
          <TypeIcon type={issue.type} /><span className="font-medium text-ink">{issue.key}</span>
        </nav>
        <div className="ml-auto flex gap-1">
          <IconButton label="Copiar link" icon={Link2} onClick={() => navigator.clipboard.writeText(`${location.origin}/p/${project.key}/resumo?tarefa=${issue.key}`).then(() => toast.success("Link copiado"), () => toast.error("O navegador não permitiu copiar."))} />
          {can(issue.role, "issue.delete") && !issue.archived && <Menu trigger={<Button variant="ghost" icon={Ellipsis} aria-label="Mais ações" />} items={[{ label: "Excluir tarefa", icon: Trash2, danger: true, onSelect: () => setConfirming(true) }]} />}
          <D.Close asChild><Button variant="ghost" icon={X} aria-label="Fechar" /></D.Close>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[1fr_360px] lg:overflow-hidden">
        <div className="space-y-7 p-4 sm:px-7 sm:pt-2 sm:pb-7 lg:overflow-y-auto">
          <Title issue={issue} editable={editable} onSave={(title) => save.mutate({ title })} />
          <Description issue={issue} editable={editable} />
          <Children issue={issue} project={project} editable={editable} />
          <Dependencies issue={issue} editable={editable} />
          {(project.github || issue.commits.length > 0) && <Commits issue={issue} />}
          <Attachments issue={issue} editable={editable} meId={me?.id} canManage={can(issue.role, "project.edit")} />
          <section>
            <Segments tabs label="Atividade" className="mb-4" value={tab} onChange={setTab} options={[["comentarios", `Comentários (${issue.commentList.length})`], ["historico", "Histórico"]]} />
            {tab === "comentarios" ? <Comments issue={issue} people={project.people} canComment={can(issue.role, "comment.create") && !issue.archived} /> : <ActivityList items={issue.activity} />}
          </section>
        </div>
        <aside aria-label="Detalhes" className="m-3 mt-1 rounded-2xl bg-ground p-4 lg:overflow-y-auto">
          <div className="mb-2 flex items-center gap-2">
            <select aria-label="Status" disabled={!editable} value={issue.statusId} onChange={(e) => save.mutate({ statusId: e.target.value })} className="field w-auto font-semibold">{allowed.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            {save.isPending && <span role="status" className="text-[13px] text-soft">Salvando</span>}
          </div>
          <StatusLine shape={shapesOf(project.statuses).get(status.id)!} className="mx-1 mb-3" />
          <Row label="Responsável"><span className="flex items-center gap-1"><Avatar person={person(issue.assigneeId)} size={24} />{picker(issue.assigneeId, "assigneeId", project.people.map((p) => [p.id, p.name]), "Sem responsável")}</span></Row>
          <Row label="Criador"><span className="flex items-center gap-1.5 py-1"><Avatar person={person(issue.reporterId)} size={24} />{person(issue.reporterId)?.name ?? "Pessoa removida"}</span></Row>
          <Row label="Prioridade"><span className="flex items-center gap-1"><PriorityIcon priority={issue.priority} />{picker(issue.priority, "priority", PRIORITIES.map((p) => [p, PRIORITY_LABEL[p]]))}</span></Row>
          <Row label="Tipo">{issue.type === "SUBTASK" ? <span className="px-2.5 py-1.5">Subtask</span> : picker(issue.type, "type", (["EPIC", "STORY", "TASK", "BUG"] as const).map((t) => [t, TYPE_LABEL[t]]))}</Row>
          {project.type === "SCRUM" && issue.type !== "EPIC" && <Row label="Sprint">{issue.type === "SUBTASK" ? <span className="px-2.5 py-1.5">{project.sprints.find((s) => s.id === issue.sprintId)?.name ?? "Backlog"}</span> : picker(issue.sprintId, "sprintId", sprintOptions.map((s) => [s.id, s.name]), "Backlog")}</Row>}
          {issue.type !== "EPIC" && issue.type !== "SUBTASK" && <Row label="Epic">{picker(issue.epicId, "epicId", siblings?.filter((i) => i.type === "EPIC").map((i) => [i.id, i.title]) ?? [], "Nenhuma")}</Row>}
          <Row label="Story points"><NumberInput value={issue.storyPoints} disabled={!editable} onSave={(storyPoints) => save.mutate({ storyPoints })} /></Row>
          <Row label="Início"><DateInput value={issue.startDate} disabled={!editable} onSave={(startDate) => save.mutate({ startDate })} /></Row>
          <Row label="Vencimento"><DateInput value={issue.dueDate} disabled={!editable} onSave={(dueDate) => save.mutate({ dueDate })} /></Row>
          <Row label="Versão">{picker(issue.versionId, "versionId", project.versions.map((v) => [v.id, v.name]), "Nenhuma")}</Row>
          <div className="pt-3"><p className="mb-1.5 text-soft">Labels</p><LabelInput disabled={!editable} value={issue.labels} onChange={(labels) => save.mutate({ labels })} suggestions={project.labels} /></div>
          <div className="pt-3"><p className="mb-1.5 text-soft">Componentes</p><CheckList disabled={!editable} options={project.components} value={issue.componentIds} onChange={(componentIds) => save.mutate({ componentIds })} empty="Nenhum componente no projeto." /></div>
          <p className="pt-5 text-[13px] text-soft">Criada em {new Date(issue.createdAt).toLocaleString("pt-BR")}<br />Atualizada em {new Date(issue.updatedAt).toLocaleString("pt-BR")}</p>
        </aside>
      </div>
      <Confirm open={confirming} title={`Excluir ${issue.key}`} text="A tarefa e suas subtarefas saem do projeto para todos." action="Excluir tarefa" loading={remove.isPending} onClose={() => setConfirming(false)} onConfirm={() => remove.mutate()} />
    </>
  );
}

function Title({ issue, editable, onSave }: { issue: IssueDetail; editable: boolean; onSave: (t: string) => void }) {
  const [text, setText] = useState(issue.title);
  useEffect(() => setText(issue.title), [issue.title]);
  const commit = () => (text.trim() && text.trim() !== issue.title ? onSave(text.trim()) : setText(issue.title));
  return (
    <div><D.Title className="sr-only">{issue.key} {issue.title}</D.Title>
      <textarea aria-label="Título" rows={1} readOnly={!editable} maxLength={255} value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(), e.currentTarget.blur(); if (e.key === "Escape") e.stopPropagation(), setText(issue.title); }}
        className="-mx-3 field-sizing-content w-[calc(100%+24px)] resize-none rounded-xl px-3 py-1.5 text-[28px] leading-tight font-light tracking-tight hover:bg-ground focus:bg-card" />
    </div>
  );
}

function Description({ issue, editable }: { issue: IssueDetail; editable: boolean }) {
  const [draft, setDraft] = useState<{ html: string; base: string } | null>(null);
  const save = useAction((d: { html: string; base: string }) => api("PATCH", `/issues/${issue.id}`, { description: d.html, baseUpdatedAt: d.base }), { onSuccess: () => setDraft(null) });
  const edit = () => setDraft({ html: issue.description, base: issue.updatedAt });
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between"><h2>Descrição</h2>{editable && !draft && <Button variant="ghost" onClick={edit}>Editar</Button>}</div>
      {draft ? <div className="space-y-2"><RichEditor label="Descrição" value={draft.html} onChange={(html) => setDraft({ ...draft, html })} /><div className="flex gap-2"><Button variant="primary" loading={save.isPending} onClick={() => save.mutate(draft)}>Salvar</Button><Button onClick={() => setDraft(null)}>Cancelar</Button></div></div>
        // O HTML foi limpo no servidor antes de ser gravado (cleanHtml).
        : issue.description ? <div className="rich" dangerouslySetInnerHTML={{ __html: issue.description }} /> : <p className="text-soft">Sem descrição.</p>}
    </section>
  );
}

function Children({ issue, project, editable }: { issue: IssueDetail; project: ProjectDetail; editable: boolean }) {
  const { open } = useIssueParam();
  const [title, setTitle] = useState("");
  const isEpic = issue.type === "EPIC";
  const add = useAction((t: string) => api("POST", `/projects/${project.key}/issues`, isEpic ? { title: t, type: "TASK", epicId: issue.id } : { title: t, parentId: issue.id }), { onSuccess: () => setTitle("") });
  if (issue.type === "SUBTASK") return null;
  const status = (id: string) => project.statuses.find((s) => s.id === id)!;
  return (
    <section>
      <h2 className="mb-2">{isEpic ? "Tarefas da epic" : "Subtarefas"}</h2>
      {issue.children.length > 0 && <><Weave threads={issue.children.map((c) => shapesOf(project.statuses).get(c.statusId)!)} />
        <ul className="rows mt-3">{issue.children.map((c) => <li key={c.id} className="flex items-center min-h-12 gap-2.5 px-3 py-1.5"><TypeIcon type={c.type} /><button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => open(c.key)}><span className="mr-2 text-soft">{c.key}</span>{c.title}</button><span className="w-9 shrink-0 sm:w-30"><StatusChip {...status(c.statusId)} shape={shapesOf(project.statuses).get(c.statusId)} /></span><Avatar person={project.people.find((p) => p.id === c.assigneeId)} size={28} /></li>)}</ul></>}
      {editable && <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) add.mutate(title); }}><input className="field" aria-label={isEpic ? "Nova tarefa da epic" : "Nova subtarefa"} placeholder={isEpic ? "Adicionar tarefa à epic" : "Adicionar subtarefa"} value={title} onChange={(e) => setTitle(e.target.value)} /><Button type="submit" loading={add.isPending} disabled={!title.trim()}>Adicionar</Button></form>}
    </section>
  );
}

function Dependencies({ issue, editable }: { issue: IssueDetail; editable: boolean }) {
  const { open } = useIssueParam();
  const [key, setKey] = useState("");
  const add = useAction((blocker: string) => api("POST", `/issues/${issue.id}/dependencies`, { blocker }), { onSuccess: () => setKey("") });
  const remove = useAction((d: { blocked: string; blocker: string }) => api("DELETE", `/issues/${d.blocked}/dependencies/${d.blocker}`));
  const list = (label: string, items: IssueDetail["blocks"], pair: (id: string) => { blocked: string; blocker: string }) => items.length > 0 && (
    <div className="mb-2"><p className="mb-1 text-soft">{label}</p><ul className="rows">{items.map((d) => <li key={d.id} className="flex items-center min-h-12 gap-2.5 px-3 py-1.5"><button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => open(d.key)}><span className="mr-2 text-soft">{d.key}</span>{d.title}</button><span className="w-9 shrink-0 sm:w-30"><StatusChip name={d.status} category={d.category as "TODO"} /></span>{editable && <IconButton label="Remover dependência" icon={X} onClick={() => remove.mutate(pair(d.id))} />}</li>)}</ul></div>
  );
  if (!editable && !issue.blockedBy.length && !issue.blocks.length) return null;
  return (
    <section>
      <h2 className="mb-2">Dependências</h2>
      {list("Bloqueada por", issue.blockedBy, (id) => ({ blocked: issue.id, blocker: id }))}{list("Bloqueia", issue.blocks, (id) => ({ blocked: id, blocker: issue.id }))}
      {editable && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (key.trim()) add.mutate(key); }}><input className="field" aria-label="Identificador da tarefa que bloqueia esta" placeholder={`Bloqueada por (ex.: ${issue.projectKey}-1)`} value={key} onChange={(e) => setKey(e.target.value)} /><Button type="submit" loading={add.isPending} disabled={!key.trim()}>Vincular</Button></form>}
    </section>
  );
}

function Commits({ issue }: { issue: IssueDetail }) {
  return (
    <section>
      <h2 className="mb-2">Código</h2>
      {!issue.commits.length ? <p className="text-soft">Escreva <strong className="font-semibold text-ink">{issue.key}</strong> na mensagem do commit e ele aparece aqui.</p> : (
        <ul className="rows">{issue.commits.map((c) => <li key={c.repo + c.sha} className="flex min-h-12 items-center gap-2.5 px-3 py-1.5">
          <GitCommitHorizontal size={18} className="shrink-0 text-soft" aria-hidden />
          <div className="min-w-0 flex-1"><a href={c.url} target="_blank" rel="noreferrer" className="block truncate hover:underline">{c.title}</a><p className="truncate text-[13px] text-soft">{c.author}, {timeAgo(c.committedAt)} em {c.repo}</p></div>
          <code className="text-[13px] text-soft">{c.sha.slice(0, 7)}</code>
        </li>)}</ul>
      )}
    </section>
  );
}

const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
function Attachments({ issue, editable, meId, canManage }: { issue: IssueDetail; editable: boolean; meId?: string; canManage: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<{ id: string; fileName: string } | null>(null);
  const upload = useAction(async (files: File[]) => { for (const file of files) { const form = new FormData(); form.append("file", file); await api("POST", `/issues/${issue.id}/attachments`, form); } }, { success: "Anexo enviado" });
  const remove = useAction((id: string) => api("DELETE", `/attachments/${id}`), { success: "Anexo removido", onSuccess: () => setRemoving(null) });
  return (
    <section onDragOver={(e) => editable && e.preventDefault()} onDrop={(e) => { if (!editable) return; e.preventDefault(); if (e.dataTransfer.files.length) upload.mutate([...e.dataTransfer.files]); }}>
      <div className="mb-2 flex items-center justify-between"><h2>Anexos</h2>{editable && <Button variant="ghost" icon={Paperclip} loading={upload.isPending} onClick={() => input.current?.click()}>Anexar arquivo</Button>}</div>
      <input ref={input} type="file" multiple hidden aria-label="Arquivo para anexar" onChange={(e) => { if (e.target.files?.length) upload.mutate([...e.target.files]); e.target.value = ""; }} />
      {!issue.attachmentList.length ? <p className="text-soft">{editable ? "Arraste arquivos para cá ou use o botão. Até 4 MB cada." : "Nenhum anexo."}</p> : (
        <ul className="grid gap-2 sm:grid-cols-2">{issue.attachmentList.map((a) => <li key={a.id} className="flex items-center gap-3 rounded-lg bg-ground p-2">
          {a.mimeType.startsWith("image/") ? <img src={`/api/attachments/${a.id}`} alt="" className="size-11 rounded-md object-cover" /> : <span className="grid size-11 place-items-center rounded-md bg-card"><Paperclip size={16} /></span>}
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.fileName}</p><p className="text-[13px] text-soft">{fileSize(a.size)}, {a.uploader}</p></div>
          <a href={`/api/attachments/${a.id}`} download={a.fileName} aria-label={`Baixar ${a.fileName}`} className="grid size-10 place-items-center rounded-full hover:bg-tint"><Download size={16} /></a>
          {editable && (a.uploaderId === meId || canManage) && <IconButton label={`Remover ${a.fileName}`} icon={Trash2} onClick={() => setRemoving(a)} />}
        </li>)}</ul>
      )}
      <Confirm open={!!removing} title="Remover anexo" text={`${removing?.fileName ?? ""} será apagado do servidor.`} action="Remover" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </section>
  );
}

function NumberInput({ value, disabled, onSave }: { value: number | null; disabled: boolean; onSave: (v: number | null) => void }) {
  const [text, setText] = useState(value?.toString() ?? "");
  useEffect(() => setText(value?.toString() ?? ""), [value]);
  const commit = () => {
    const n = text.trim() === "" ? null : Number(text.replace(",", "."));
    if (n !== null && (Number.isNaN(n) || n < 0 || n > 999)) return toast.error("Use um número de 0 a 999."), setText(value?.toString() ?? "");
    if (n !== value) onSave(n);
  };
  return <input className={inline} inputMode="decimal" placeholder="Sem estimativa" disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}
function DateInput({ value, disabled, onSave }: { value: string | null; disabled: boolean; onSave: (v: string | null) => void }) {
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);
  return <input type="date" className={inline} disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => (text || null) !== value && onSave(text || null)} />;
}
