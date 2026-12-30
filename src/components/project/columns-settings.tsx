"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/kit";
import { useAction, useIssues } from "@/hooks/queries";
import { api } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/labels";
import type { CategoryName, ProjectDetail } from "@/lib/types";

type Row = { id?: string; name: string; category: CategoryName; wipLimit: number | null };

export function ColumnsSettings({ project, editable }: { project: ProjectDetail; editable: boolean }) {
  const { data: issues } = useIssues(project.key);
  const [rows, setRows] = useState<Row[]>(project.statuses.map(({ position: _p, ...s }) => s));
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const save = useAction(() => api("PUT", `/projects/${project.key}/statuses`, { statuses: rows, moveTo }), { success: "Colunas salvas" });
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const swap = (i: number, by: number) => { const next = [...rows]; [next[i], next[i + by]] = [next[i + by], next[i]]; setRows(next); };
  const removed = project.statuses.filter((s) => !rows.some((r) => r.id === s.id) && issues?.some((i) => i.statusId === s.id));
  return (
    <fieldset disabled={!editable} className="max-w-3xl space-y-3">
      <p className="text-soft">A etapa define como a coluna conta nos relatórios. O limite avisa quando há tarefas demais nela.</p>
      <ul className="space-y-2">{rows.map((r, i) => (
        <li key={r.id ?? `n${i}`} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <input aria-label="Nome da coluna" className="field" value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
          <select aria-label={`Etapa de ${r.name}`} className="field w-40!" value={r.category} onChange={(e) => set(i, { category: e.target.value as CategoryName })}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select>
          <input aria-label={`Limite de ${r.name}`} type="number" min={1} max={999} placeholder="Sem limite" className="field w-32!" value={r.wipLimit ?? ""} onChange={(e) => set(i, { wipLimit: e.target.value ? Number(e.target.value) : null })} />
          <span className="flex"><IconButton label={`Subir ${r.name}`} icon={ArrowUp} disabled={i === 0} onClick={() => swap(i, -1)} /><IconButton label={`Descer ${r.name}`} icon={ArrowDown} disabled={i === rows.length - 1} onClick={() => swap(i, 1)} /><IconButton label={`Remover ${r.name}`} icon={Trash2} disabled={rows.length <= 2} onClick={() => setRows(rows.filter((_, n) => n !== i))} /></span>
        </li>))}</ul>
      {removed.map((s) => <label key={s.id} className="flex flex-wrap items-center gap-2 rounded-md bg-[#fbefd3] px-3 py-2">Mover as tarefas de “{s.name}” para<select className="field w-auto" value={moveTo[s.id] ?? ""} onChange={(e) => setMoveTo({ ...moveTo, [s.id]: e.target.value })}><option value="">Escolha</option>{rows.filter((r) => r.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>)}
      {editable && <div className="flex gap-2"><Button icon={Plus} onClick={() => setRows([...rows, { name: "", category: "DOING", wipLimit: null }])}>Adicionar coluna</Button><Button variant="primary" loading={save.isPending} disabled={rows.some((r) => !r.name.trim()) || removed.some((s) => !moveTo[s.id])} onClick={() => save.mutate()}>Salvar colunas</Button></div>}
    </fieldset>
  );
}

export function WorkflowSettings({ project, editable }: { project: ProjectDetail; editable: boolean }) {
  const [restricted, setRestricted] = useState(project.workflow.restricted);
  const [pairs, setPairs] = useState(new Set(project.workflow.transitions.map((t) => `${t.fromId}>${t.toId}`)));
  const save = useAction(() => api("PUT", `/projects/${project.key}/workflow`, { restricted, transitions: [...pairs].map((p) => { const [fromId, toId] = p.split(">"); return { fromId, toId }; }) }), { success: "Fluxo salvo" });
  const toggle = (id: string) => setPairs((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  return (
    <fieldset disabled={!editable} className="space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" className="accent-plum" checked={restricted} onChange={(e) => setRestricted(e.target.checked)} />Permitir só as mudanças de status marcadas abaixo</label>
      {restricted && <div className="overflow-x-auto"><table className="text-left"><thead><tr><th className="p-2 font-medium">De / Para</th>{project.statuses.map((s) => <th key={s.id} className="p-2 font-medium">{s.name}</th>)}</tr></thead><tbody>{project.statuses.map((from) => <tr key={from.id} className="border-t"><th className="p-2 font-medium">{from.name}</th>{project.statuses.map((to) => <td key={to.id} className="p-2 text-center">{from.id !== to.id && <input type="checkbox" className="accent-plum" aria-label={`De ${from.name} para ${to.name}`} checked={pairs.has(`${from.id}>${to.id}`)} onChange={() => toggle(`${from.id}>${to.id}`)} />}</td>)}</tr>)}</tbody></table></div>}
      {editable && <Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Salvar fluxo</Button>}
    </fieldset>
  );
}
