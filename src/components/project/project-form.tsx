"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Field } from "@/components/ui/kit";
import { PROJECT_ICONS, ProjectIcon } from "@/components/ui/marks";
import { usePeople } from "@/hooks/queries";
import { PROJECT_TYPE_LABEL } from "@/lib/labels";
import type { ProjectDetail } from "@/lib/types";

const COLORS = ["#7A3B5E", "#2F6F73", "#A65A1F", "#4B5AA3", "#6B7A1E", "#9C3D3D", "#3F7D55", "#5F566A"];
const HINT = { SCRUM: "Trabalho em sprints, com backlog e velocidade.", KANBAN: "Fluxo contínuo, com limite de tarefas por coluna.", TASKS: "Lista simples de tarefas, sem cerimônias." };
export type ProjectValues = { name: string; key: string; description: string; icon: string; color: string; type: ProjectDetail["type"]; methodology: string; leadId: string | null; memberIds: string[] };
const suggestKey = (name: string) => {
  const words = name.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().split(/\s+/).filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join("") : words[0] ?? "";
  return key.replace(/^\d+/, "").slice(0, 5);
};

export function ProjectForm({ initial, onSubmit, loading, submit, disabled }: { initial?: ProjectDetail; onSubmit: (v: ProjectValues) => void; loading: boolean; submit: string; disabled?: boolean }) {
  const { data: people } = usePeople();
  const [v, setV] = useState<ProjectValues>({ name: initial?.name ?? "", key: initial?.key ?? "", description: initial?.description ?? "", icon: initial?.icon ?? "layers", color: initial?.color ?? COLORS[0], type: initial?.type ?? "SCRUM", methodology: initial?.methodology ?? "", leadId: initial?.leadId ?? null, memberIds: [] });
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<ProjectValues>) => setV((old) => ({ ...old, ...patch }));
  const keyOk = /^[A-Z][A-Z0-9]{1,9}$/.test(v.key);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(v); }}><fieldset disabled={disabled} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
        <Field label="Nome">{(p) => <input {...p} required minLength={2} maxLength={80} className="field" value={v.name} onChange={(e) => set({ name: e.target.value, ...(!initial && !touched && { key: suggestKey(e.target.value) }) })} />}</Field>
        <Field label="Chave" hint={initial ? "Não pode mudar." : `Ex.: ${keyOk ? v.key : "DEV"}-1`} error={!initial && v.key && !keyOk ? "2 a 10 letras ou números." : undefined}>{(p) => <input {...p} required disabled={!!initial} className="field uppercase" value={v.key} onChange={(e) => { setTouched(true); set({ key: e.target.value.toUpperCase() }); }} />}</Field>
      </div>
      <Field label="Tipo de projeto" hint={HINT[v.type]}>{(p) => <select {...p} className="field" value={v.type} onChange={(e) => set({ type: e.target.value as ProjectValues["type"] })}>{Object.entries(PROJECT_TYPE_LABEL).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>}</Field>
      <Field label="Descrição">{(p) => <textarea {...p} rows={2} className="field" value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Responsável">{(p) => <select {...p} className="field" value={v.leadId ?? ""} onChange={(e) => set({ leadId: e.target.value || null })}><option value="">{initial ? "Ninguém" : "Eu"}</option>{people?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>
        <Field label="Metodologia" hint="Texto livre, como: sprints de duas semanas.">{(p) => <input {...p} maxLength={120} className="field" value={v.methodology} onChange={(e) => set({ methodology: e.target.value })} />}</Field>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <ProjectIcon icon={v.icon} color={v.color} size={44} />
        <div role="radiogroup" aria-label="Ícone" className="flex flex-wrap gap-1">{Object.entries(PROJECT_ICONS).map(([id, Icon]) => <button key={id} type="button" role="radio" aria-checked={v.icon === id} aria-label={id} onClick={() => set({ icon: id })} className={clsx("grid size-8 place-items-center rounded-md border", v.icon === id ? "border-plum bg-plum-wash" : "border-transparent hover:bg-wash")}><Icon size={17} /></button>)}</div>
        <div role="radiogroup" aria-label="Cor" className="flex gap-1.5">{COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={v.color === c} aria-label={`Cor ${c}`} onClick={() => set({ color: c })} style={{ background: c }} className={clsx("size-6 rounded-full", v.color === c && "ring-2 ring-ink ring-offset-2")} />)}</div>
      </div>
      {!initial && people && people.length > 1 && <fieldset><legend className="mb-1 text-[13px] font-medium">Equipe</legend><div className="grid max-h-36 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">{people.map((x) => <label key={x.id} className="flex items-center gap-2"><input type="checkbox" className="accent-plum" checked={v.memberIds.includes(x.id)} onChange={(e) => set({ memberIds: e.target.checked ? [...v.memberIds, x.id] : v.memberIds.filter((m) => m !== x.id) })} />{x.name}</label>)}</div></fieldset>}
      {!disabled && <div className="flex justify-end"><Button type="submit" variant="primary" loading={loading} disabled={!keyOk && !initial}>{submit}</Button></div>}
    </fieldset></form>
  );
}
