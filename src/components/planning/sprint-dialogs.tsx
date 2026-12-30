"use client";
import { useState } from "react";
import { Button, Field, Modal } from "@/components/ui/kit";
import { useAction, useIssues } from "@/hooks/queries";
import { api } from "@/lib/api";
import { addDays, localDay } from "@/lib/dates";
import type { ProjectDetail, Sprint } from "@/lib/types";

/** Edita um sprint ou o inicia (start), quando as datas são obrigatórias. */
export function SprintForm({ sprint, start, onClose }: { sprint: Sprint; start?: boolean; onClose: () => void }) {
  const [v, setV] = useState({ name: sprint.name, goal: sprint.goal, startDate: sprint.startDate ?? (start ? localDay() : ""), endDate: sprint.endDate ?? (start ? addDays(localDay(), 13) : "") });
  const save = useAction(() => api(start ? "POST" : "PATCH", `/sprints/${sprint.id}${start ? "/start" : ""}`, { ...v, startDate: v.startDate || null, endDate: v.endDate || null }), { success: start ? `${v.name} iniciado` : "Sprint salvo", onSuccess: onClose });
  const bad = !!v.startDate && !!v.endDate && v.startDate > v.endDate;
  return (
    <Modal open title={start ? "Iniciar sprint" : "Editar sprint"} onClose={onClose} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={save.isPending} disabled={bad || !v.name.trim() || (start && (!v.startDate || !v.endDate))} onClick={() => save.mutate()}>{start ? "Iniciar sprint" : "Salvar"}</Button></>}>
      <div className="space-y-4">
        <Field label="Nome">{(p) => <input {...p} className="field" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Início">{(p) => <input {...p} type="date" className="field" value={v.startDate} onChange={(e) => setV({ ...v, startDate: e.target.value })} />}</Field>
          <Field label="Término" error={bad ? "Escolha uma data depois do início." : undefined}>{(p) => <input {...p} type="date" className="field" value={v.endDate} onChange={(e) => setV({ ...v, endDate: e.target.value })} />}</Field>
        </div>
        <Field label="Objetivo">{(p) => <textarea {...p} rows={3} className="field" value={v.goal} onChange={(e) => setV({ ...v, goal: e.target.value })} />}</Field>
      </div>
    </Modal>
  );
}

export function CompleteSprint({ project, sprint, onClose }: { project: ProjectDetail; sprint: Sprint; onClose: () => void }) {
  const { data: issues } = useIssues(project.key);
  const [destination, setDestination] = useState("backlog");
  const done = new Set(project.statuses.filter((s) => s.category === "DONE").map((s) => s.id));
  const inside = issues?.filter((i) => i.sprintId === sprint.id && i.type !== "SUBTASK") ?? [];
  const open = inside.filter((i) => !done.has(i.statusId)).length;
  const complete = useAction(() => api("POST", `/sprints/${sprint.id}/complete`, { destination }), { success: `${sprint.name} concluído`, onSuccess: onClose });
  return (
    <Modal open title={`Concluir ${sprint.name}`} onClose={onClose} size="sm" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={complete.isPending} onClick={() => complete.mutate()}>Concluir sprint</Button></>}>
      <p className="mb-4">{inside.length - open} concluídas e {open} em aberto.</p>
      {open > 0 && <Field label="Mover tarefas em aberto para">{(p) => <select {...p} className="field" value={destination} onChange={(e) => setDestination(e.target.value)}><option value="backlog">Backlog</option><option value="new">Novo sprint</option>{project.sprints.filter((s) => s.state === "PLANNED").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field>}
    </Modal>
  );
}
