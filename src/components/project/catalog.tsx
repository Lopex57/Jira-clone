"use client";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Confirm, Empty, Field, IconButton, Modal } from "@/components/ui/kit";
import { StatusChip, Weave } from "@/components/ui/marks";
import { useAction, useIssues } from "@/hooks/queries";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import type { ProjectDetail } from "@/lib/types";

type Item = { id: string; name: string; description: string; releaseDate?: string | null; released?: boolean };
const TEXT = {
  components: { one: "componente", empty: "Componentes dividem o projeto em partes, como interface ou integrações.", field: "component" },
  versions: { one: "versão", empty: "Versões reúnem o que será entregue junto e quando.", field: "version" },
};

/** Tela única para componentes e versões, que têm o mesmo ciclo de vida. */
export function Catalog({ project, kind }: { project: ProjectDetail; kind: "components" | "versions" }) {
  const { data: issues } = useIssues(project.key);
  const [editing, setEditing] = useState<Item | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const text = TEXT[kind];
  const versions = kind === "versions";
  const editable = can(project.role, "project.edit") && !project.archived;
  const save = useAction(({ id, ...v }: Item) => api(id ? "PATCH" : "POST", `/projects/${project.key}/${kind}${id ? `/${id}` : ""}`, { ...v, releaseDate: v.releaseDate || null }), { success: "Salvo", onSuccess: () => setEditing(null) });
  const remove = useAction((id: string) => api("DELETE", `/projects/${project.key}/${kind}/${id}`), { success: "Excluído", onSuccess: () => setRemoving(null) });
  const category = new Map(project.statuses.map((s) => [s.id, s.category]));
  const items: Item[] = project[kind];
  const add = editable && <Button variant="primary" onClick={() => setEditing({ id: "", name: "", description: "", releaseDate: null, released: false })}>Criar {text.one}</Button>;
  return (
    <div className="space-y-4">
      {!items.length ? <Empty title="Nada por aqui ainda" text={text.empty} action={add} /> : <>
        <div>{add}</div>
        <ul className="divide-y rounded-lg border">{items.map((i) => {
          const inside = issues?.filter((x) => (versions ? x.versionId === i.id : x.componentIds.includes(i.id))) ?? [];
          return <li key={i.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
            <div className="min-w-48 flex-1"><p className="flex items-center gap-2 font-semibold">{i.name}{versions && <StatusChip name={i.released ? "Lançada" : "Em preparo"} category={i.released ? "DONE" : "TODO"} />}</p>{i.description && <p>{i.description}</p>}{i.releaseDate && <p className="text-soft">Lançamento em {formatDay(i.releaseDate, { day: "2-digit", month: "long", year: "numeric" })}</p>}</div>
            <div className="w-52"><Weave threads={inside.map((x) => category.get(x.statusId)!)} height={10} /><Link className="text-xs text-plum hover:underline" href={`/busca?q=${encodeURIComponent(`project = "${project.key}" AND ${text.field} = "${i.name.replace(/["\\]/g, "\\$&")}"`)}`}>{inside.length} tarefas</Link></div>
            {editable && <div className="flex"><IconButton label={`Editar ${i.name}`} icon={Pencil} onClick={() => setEditing(i)} /><IconButton label={`Excluir ${i.name}`} icon={Trash2} onClick={() => setRemoving(i)} /></div>}
          </li>;
        })}</ul></>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Editar ${text.one}` : `Criar ${text.one}`} size="sm" footer={<><Button onClick={() => setEditing(null)}>Cancelar</Button><Button variant="primary" loading={save.isPending} disabled={!editing?.name.trim()} onClick={() => save.mutate(editing!)}>Salvar</Button></>}>
        {editing && <div className="space-y-4">
          <Field label="Nome">{(p) => <input {...p} className="field" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />}</Field>
          <Field label="Descrição">{(p) => <textarea {...p} rows={2} className="field" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />}</Field>
          {versions && <><Field label="Data de lançamento">{(p) => <input {...p} type="date" className="field" value={editing.releaseDate ?? ""} onChange={(e) => setEditing({ ...editing, releaseDate: e.target.value })} />}</Field><label className="flex items-center gap-2"><input type="checkbox" className="accent-plum" checked={editing.released} onChange={(e) => setEditing({ ...editing, released: e.target.checked })} />Já foi lançada</label></>}
        </div>}
      </Modal>
      <Confirm open={!!removing} title={`Excluir ${removing?.name ?? ""}`} text="As tarefas continuam no projeto, sem este vínculo." action="Excluir" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </div>
  );
}
