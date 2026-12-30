"use client";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ProjectPage } from "@/components/layout/page";
import { ColumnsSettings, WorkflowSettings } from "@/components/project/columns-settings";
import { ProjectForm, type ProjectValues } from "@/components/project/project-form";
import { Avatar, Button, Confirm, IconButton } from "@/components/ui/kit";
import { useAction, usePeople } from "@/hooks/queries";
import { api } from "@/lib/api";
import { can, ROLE_LABEL, type RoleName } from "@/lib/permissions";
import type { ProjectDetail } from "@/lib/types";

const TABS = { geral: "Geral", pessoas: "Pessoas", colunas: "Colunas", fluxo: "Fluxo de trabalho" };
type Tab = keyof typeof TABS;

export default function Page() {
  return <ProjectPage title="Configurações">{(p) => <Settings project={p} />}</ProjectPage>;
}

function Settings({ project }: { project: ProjectDetail }) {
  const router = useRouter();
  const asked = useSearchParams().get("aba") as Tab;
  const tab = asked in TABS ? asked : "geral";
  const editable = can(project.role, "project.edit");
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Configurações" className="flex gap-5 overflow-x-auto border-b">{(Object.keys(TABS) as Tab[]).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => router.replace(`?aba=${t}`)} className={clsx("-mb-px border-b-2 pb-2 font-medium whitespace-nowrap", tab === t ? "border-plum text-plum-dark" : "border-transparent text-soft hover:text-ink")}>{TABS[t]}</button>)}</div>
      {!editable && <p className="text-soft">Seu perfil permite consultar, mas não alterar estas configurações.</p>}
      {tab === "geral" && <General project={project} editable={editable} />}
      {tab === "pessoas" && <Members project={project} editable={editable} />}
      {tab === "colunas" && <ColumnsSettings key={project.statuses.map((s) => s.id + s.name + s.position).join()} project={project} editable={editable} />}
      {tab === "fluxo" && <WorkflowSettings key={project.statuses.map((s) => s.id).join()} project={project} editable={editable} />}
    </div>
  );
}

function General({ project, editable }: { project: ProjectDetail; editable: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);
  const save = useAction(({ key: _k, memberIds: _m, ...v }: ProjectValues) => api("PATCH", `/projects/${project.key}`, v), { success: "Projeto salvo" });
  const archive = useAction(() => api("PATCH", `/projects/${project.key}`, { archived: !project.archived }), { success: project.archived ? "Projeto reativado" : "Projeto arquivado", onSuccess: () => setConfirm(null) });
  const remove = useAction(() => api("DELETE", `/projects/${project.key}`, { confirm: project.key }), { success: "Projeto excluído", onSuccess: () => router.replace("/projetos") });
  return (
    <div className="max-w-2xl space-y-8">
      <ProjectForm initial={project} submit="Salvar projeto" loading={save.isPending} disabled={!editable} onSubmit={(v) => save.mutate(v)} />
      {editable && <section className="space-y-3 border-t pt-5"><h2>Encerrar o projeto</h2><p className="text-soft">Arquivar mantém tudo para consulta e pode ser desfeito. Excluir remove o projeto para todos.</p><div className="flex gap-2">{project.archived ? <Button loading={archive.isPending} onClick={() => archive.mutate()}>Reativar</Button> : <Button onClick={() => setConfirm("archive")}>Arquivar</Button>}{can(project.role, "project.delete") && <Button variant="danger" onClick={() => setConfirm("delete")}>Excluir projeto</Button>}</div></section>}
      <Confirm open={confirm === "archive"} title={`Arquivar ${project.name}`} text="Ninguém poderá alterar tarefas até o projeto ser reativado." action="Arquivar" loading={archive.isPending} onClose={() => setConfirm(null)} onConfirm={() => archive.mutate()} />
      <Confirm key={confirm} open={confirm === "delete"} phrase={project.key} title={`Excluir ${project.name}`} text="Todas as tarefas, sprints e relatórios deixam de ficar acessíveis." action="Excluir projeto" loading={remove.isPending} onClose={() => setConfirm(null)} onConfirm={() => remove.mutate()} />
    </div>
  );
}

function Members({ project, editable }: { project: ProjectDetail; editable: boolean }) {
  const { data: people } = usePeople();
  const [chosen, setChosen] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const put = useAction((v: { id: string; role: RoleName }) => api("PUT", `/projects/${project.key}/members/${v.id}`, { role: v.role }), { success: "Permissão salva", onSuccess: () => setChosen("") });
  const remove = useAction((id: string) => api("DELETE", `/projects/${project.key}/members/${id}`), { success: "Pessoa removida", onSuccess: () => setRemoving(null) });
  const members = project.people.filter((p) => p.isMember);
  const outside = people?.filter((p) => !members.some((m) => m.id === p.id)) ?? [];
  const isAdmin = (id: string) => people?.find((p) => p.id === id)?.role === "ADMIN";
  return (
    <div className="max-w-2xl space-y-4">
      {editable && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (chosen) put.mutate({ id: chosen, role: "MEMBER" }); }}><select aria-label="Pessoa para adicionar" className="field" value={chosen} onChange={(e) => setChosen(e.target.value)}><option value="">{outside.length ? "Escolha uma pessoa do espaço" : "Todas as pessoas do espaço já participam"}</option>{outside.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Button type="submit" variant="primary" disabled={!chosen} loading={put.isPending}>Adicionar</Button></form>}
      <ul className="divide-y rounded-lg border">{members.map((p) => <li key={p.id} className="flex items-center gap-3 px-4 py-2.5"><Avatar person={p} size={30} /><div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="truncate text-xs text-soft">{p.jobTitle}</p></div>
        {isAdmin(p.id) ? <span className="text-soft">Administrador do espaço</span> : <select aria-label={`Permissão de ${p.name}`} disabled={!editable} className="field w-auto" value={p.role} onChange={(e) => put.mutate({ id: p.id, role: e.target.value as RoleName })}>{(["MANAGER", "MEMBER", "VIEWER"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>}
        {editable && <IconButton label={`Remover ${p.name}`} icon={Trash2} onClick={() => setRemoving(p)} />}</li>)}</ul>
      <Confirm open={!!removing} title={`Remover ${removing?.name ?? ""}`} text="As tarefas dessa pessoa neste projeto ficam sem responsável." action="Remover" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </div>
  );
}
