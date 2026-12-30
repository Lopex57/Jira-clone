"use client";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { ProjectPage } from "@/components/layout/page";
import { Button, Confirm, Empty, Field, IconButton, Modal, Skeleton } from "@/components/ui/kit";
import { useAction } from "@/hooks/queries";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { ACTIONS, PRIORITIES, PRIORITY_LABEL, TRIGGERS, TYPE_LABEL, type ActionName, type TriggerName } from "@/lib/labels";
import { can } from "@/lib/permissions";
import type { ProjectDetail } from "@/lib/types";

type Condition = { field: "priority" | "type" | "status" | "assignee"; op: "eq" | "neq"; value: string };
type Rule = { id: string; name: string; trigger: TriggerName; conditions: Condition[]; actions: { type: ActionName; value?: string }[]; enabled: boolean; executions: { id: string; issueKey: string | null; success: boolean; message: string; createdAt: string }[] };
const FIELD = { priority: "Prioridade", type: "Tipo", status: "Status", assignee: "Responsável" };
const BLANK: Rule = { id: "", name: "", trigger: "ISSUE_DONE", conditions: [], actions: [{ type: "NOTIFY_ASSIGNEE" }], enabled: true, executions: [] };

export default function Page() {
  return <ProjectPage title="Automações">{(p) => <Automations project={p} />}</ProjectPage>;
}
const optionsFor = (project: ProjectDetail, field: Condition["field"]): [string, string][] =>
  ({ priority: () => PRIORITIES.map((p): [string, string] => [p, PRIORITY_LABEL[p]]), type: () => Object.entries(TYPE_LABEL), status: () => project.statuses.map((s): [string, string] => [s.id, s.name]), assignee: () => [["", "Sem responsável"] as [string, string], ...project.people.map((p): [string, string] => [p.id, p.name])] })[field]();

function Automations({ project }: { project: ProjectDetail }) {
  const { data } = useQuery({ queryKey: ["automations", project.key], queryFn: () => api<Rule[]>("GET", `/projects/${project.key}/automations`) });
  const [editing, setEditing] = useState<Rule | null>(null);
  const [removing, setRemoving] = useState<Rule | null>(null);
  const editable = can(project.role, "project.edit") && !project.archived;
  const save = useAction(({ id, name, trigger, conditions, actions, enabled }: Rule) => api(id ? "PUT" : "POST", `/projects/${project.key}/automations${id ? `/${id}` : ""}`, { name, trigger, conditions, actions, enabled }), { success: "Regra salva", onSuccess: () => setEditing(null) });
  const remove = useAction((id: string) => api("DELETE", `/projects/${project.key}/automations/${id}`), { success: "Regra excluída", onSuccess: () => setRemoving(null) });
  if (!data) return <Skeleton className="h-60" />;
  const add = editable && <Button variant="primary" onClick={() => setEditing(BLANK)}>Criar regra</Button>;
  const phrase = (r: Rule) => `Quando: ${TRIGGERS[r.trigger].toLowerCase()}. ${r.conditions.map((c) => `Se ${FIELD[c.field].toLowerCase()} ${c.op === "eq" ? "for" : "não for"} ${optionsFor(project, c.field).find(([v]) => v === c.value)?.[1] ?? "um valor removido"}. `).join("")}Então: ${r.actions.map((a) => `${ACTIONS[a.type].toLowerCase()}${a.value ? ` ${a.value}` : ""}`).join(", ")}.`;
  return (
    <div className="space-y-4">
      {!data.length ? <Empty title="Nenhuma regra ainda" text="Uma regra observa um acontecimento e executa ações, como avisar o responsável." action={add} /> : <><div>{add}</div>{data.map((r) => (
        <section key={r.id} className="panel p-4">
          <div className="flex items-start gap-3"><input type="checkbox" role="switch" aria-label={`Ativar ${r.name}`} disabled={!editable} className="mt-1 accent-plum" checked={r.enabled} onChange={(e) => save.mutate({ ...r, enabled: e.target.checked })} />
            <div className="min-w-0 flex-1"><h2>{r.name}</h2><p className="text-soft">{phrase(r)}</p></div>{editable && <div className="flex"><IconButton label={`Editar ${r.name}`} icon={Pencil} onClick={() => setEditing(r)} /><IconButton label={`Excluir ${r.name}`} icon={Trash2} onClick={() => setRemoving(r)} /></div>}</div>
          <details className="mt-3 border-t pt-2"><summary className="text-soft">Execuções recentes ({r.executions.length})</summary>{!r.executions.length ? <p className="py-2 text-soft">Esta regra ainda não foi acionada.</p> : <ul className="mt-2 space-y-1">{r.executions.map((e) => <li key={e.id} className="flex flex-wrap gap-x-3"><span className={e.success ? "text-leaf" : "font-semibold text-rust"}>{e.success ? "Executada" : "Falhou"}</span>{e.issueKey && <span>{e.issueKey}</span>}<span className="min-w-0 flex-1 truncate" title={e.message}>{e.message}</span><span className="text-soft">{timeAgo(e.createdAt)}</span></li>)}</ul>}</details>
        </section>))}</>}
      {editing && <Editor project={project} rule={editing} loading={save.isPending} onChange={setEditing} onClose={() => setEditing(null)} onSave={() => save.mutate(editing)} />}
      <Confirm open={!!removing} title={`Excluir ${removing?.name ?? ""}`} text="A regra e o registro das execuções serão apagados." action="Excluir regra" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </div>
  );
}

function Editor({ project, rule, onChange, onClose, onSave, loading }: { project: ProjectDetail; rule: Rule; onChange: (r: Rule) => void; onClose: () => void; onSave: () => void; loading: boolean }) {
  const sprint = rule.trigger.startsWith("SPRINT");
  const replace = <T,>(list: T[], i: number, v: T) => list.map((x, n) => (n === i ? v : x));
  const without = <T,>(list: T[], i: number) => list.filter((_, n) => n !== i);
  const allowed = (Object.keys(ACTIONS) as ActionName[]).filter((a) => !sprint || a === "NOTIFY_LEAD" || a === "LOG_EVENT");
  return (
    <Modal open size="md" title={rule.id ? "Editar regra" : "Criar regra"} onClose={onClose} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" loading={loading} disabled={!rule.name.trim() || !rule.actions.length} onClick={onSave}>Salvar regra</Button></>}>
      <div className="space-y-5">
        <Field label="Nome">{(p) => <input {...p} className="field" value={rule.name} onChange={(e) => onChange({ ...rule, name: e.target.value })} />}</Field>
        <Field label="Quando acontecer">{(p) => <select {...p} className="field" value={rule.trigger} onChange={(e) => { const trigger = e.target.value as TriggerName; const s = trigger.startsWith("SPRINT"); onChange({ ...rule, trigger, ...(s !== sprint && { conditions: [], actions: [{ type: s ? "LOG_EVENT" : "NOTIFY_ASSIGNEE" }] }) }); }}>{Object.entries(TRIGGERS).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>}</Field>
        {!sprint && <fieldset className="space-y-2"><legend className="mb-1 text-[13px] font-medium">Se todas forem verdadeiras</legend>
          {rule.conditions.map((c, i) => <div key={i} className="flex gap-2">
            <select aria-label="Campo" className="field" value={c.field} onChange={(e) => { const field = e.target.value as Condition["field"]; onChange({ ...rule, conditions: replace(rule.conditions, i, { ...c, field, value: optionsFor(project, field)[0][0] }) }); }}>{Object.entries(FIELD).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
            <select aria-label="Comparação" className="field w-28!" value={c.op} onChange={(e) => onChange({ ...rule, conditions: replace(rule.conditions, i, { ...c, op: e.target.value as "eq" }) })}><option value="eq">é</option><option value="neq">não é</option></select>
            <select aria-label="Valor" className="field" value={c.value} onChange={(e) => onChange({ ...rule, conditions: replace(rule.conditions, i, { ...c, value: e.target.value }) })}>{optionsFor(project, c.field).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <IconButton label="Remover condição" icon={X} onClick={() => onChange({ ...rule, conditions: without(rule.conditions, i) })} /></div>)}
          <Button variant="ghost" icon={Plus} onClick={() => onChange({ ...rule, conditions: [...rule.conditions, { field: "priority", op: "eq", value: "HIGHEST" }] })}>Adicionar condição</Button></fieldset>}
        <fieldset className="space-y-2"><legend className="mb-1 text-[13px] font-medium">Então</legend>
          {rule.actions.map((a, i) => <div key={i} className="flex gap-2">
            <select aria-label="Ação" className="field" value={a.type} onChange={(e) => { const type = e.target.value as ActionName; onChange({ ...rule, actions: replace(rule.actions, i, { type, value: type === "SET_PRIORITY" ? "HIGH" : type === "ADD_LABEL" ? "" : undefined }) }); }}>{allowed.map((id) => <option key={id} value={id}>{ACTIONS[id]}</option>)}</select>
            {a.type === "SET_PRIORITY" && <select aria-label="Prioridade" className="field" value={a.value} onChange={(e) => onChange({ ...rule, actions: replace(rule.actions, i, { ...a, value: e.target.value }) })}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</select>}
            {a.type === "ADD_LABEL" && <input aria-label="Label" className="field" value={a.value} onChange={(e) => onChange({ ...rule, actions: replace(rule.actions, i, { ...a, value: e.target.value.replace(/\s/g, "-") }) })} />}
            {rule.actions.length > 1 && <IconButton label="Remover ação" icon={X} onClick={() => onChange({ ...rule, actions: without(rule.actions, i) })} />}</div>)}
          <Button variant="ghost" icon={Plus} onClick={() => onChange({ ...rule, actions: [...rule.actions, { type: "LOG_EVENT" }] })}>Adicionar ação</Button></fieldset>
      </div>
    </Modal>
  );
}
