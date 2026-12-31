"use client";
import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import clsx from "clsx";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useIssueFilter } from "@/components/issue/filters";
import { Button, buttonClass, Empty, Skeleton } from "@/components/ui/kit";
import { shapesOf, StatusLine, Weave } from "@/components/ui/marks";
import { useAction, useIssues, useMoveIssue } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { announcements, neighbours, useListsDnd, type Lists } from "@/hooks/use-lists-dnd";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/labels";
import { can } from "@/lib/permissions";
import type { IssueCard, ProjectDetail, Status } from "@/lib/types";
import { CardBody, SortableCard } from "./card";

type Group = "none" | "assignee" | "epic" | "priority";

export function Board({ project }: { project: ProjectDetail }) {
  const { data: all } = useIssues(project.key);
  const { open } = useIssueParam();
  const move = useMoveIssue(project.key);
  const filter = useIssueFilter(project, all);
  const [group, setGroup] = useState<Group>("none");
  const [subtasks, setSubtasks] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const sprint = project.sprints.find((s) => s.state === "ACTIVE");
  const scrum = project.type === "SCRUM";
  const editable = can(project.role, "issue.edit") && !project.archived;

  const scope = useMemo(() => (all ?? []).filter((i) => i.type !== "EPIC" && (!scrum || i.sprintId === sprint?.id)), [all, scrum, sprint?.id]);
  const shown = useMemo(() => scope.filter((i) => (subtasks || i.type !== "SUBTASK") && filter.matches(i)), [scope, subtasks, filter.matches]);
  const byId = useMemo(() => new Map((all ?? []).map((i) => [i.id, i])), [all]);
  const groupOf = (i: IssueCard) => ({ none: "", assignee: i.assigneeId ?? "", epic: i.epicId ?? "", priority: i.priority })[group];
  const groups: { id: string; label: string }[] = {
    none: [{ id: "", label: "" }],
    assignee: [...project.people.map((p) => ({ id: p.id, label: p.name })), { id: "", label: "Sem responsável" }],
    epic: [...(all ?? []).filter((i) => i.type === "EPIC").map((e) => ({ id: e.id, label: e.title })), { id: "", label: "Sem epic" }],
    priority: PRIORITIES.map((p) => ({ id: p as string, label: PRIORITY_LABEL[p] })),
  }[group].filter((g) => group === "none" || shown.some((i) => groupOf(i) === g.id));

  const lists: Lists = {};
  for (const g of groups) for (const s of project.statuses) lists[`${g.id}|${s.id}`] = [];
  for (const i of shown) lists[`${groupOf(i)}|${i.statusId}`]?.push(i.id);

  const dnd = useListsDnd(lists, (id, _from, to, order) => move.mutate({ issue: byId.get(id)!, patch: { statusId: to.split("|")[1] }, order, ...neighbours(order, id) }));
  if (!all) return <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-96" />)}</div>;
  if (scrum && !sprint) return <Empty title="Nenhum sprint ativo" text="Planeje o trabalho no backlog e inicie um sprint para usar o quadro." action={<Link href={`/p/${project.key}/backlog`} className={buttonClass("primary")}>Ir para o backlog</Link>} />;
  const active = dnd.activeId ? byId.get(dnd.activeId) : undefined;
  const shapes = shapesOf(project.statuses);
  const main = scope.filter((i) => i.type !== "SUBTASK");
  const ready = main.filter((i) => shapes.get(i.statusId) === "DONE").length;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="space-y-2">
        <p className="flex flex-wrap justify-between gap-x-4 text-soft"><span>{sprint && <strong className="font-semibold text-ink">{sprint.name}, </strong>}{ready} de {main.length} {main.length === 1 ? "tarefa concluída" : "tarefas concluídas"}</span>{sprint?.endDate && <span>Termina em {formatDay(sprint.endDate)}</span>}</p>
        <Weave threads={main.map((i) => shapes.get(i.statusId)!)} />
      </div>
      <div className="flex flex-wrap items-center gap-2">{filter.bar}
        <label className="flex items-center gap-1.5 sm:ml-auto"><span className="text-soft">Agrupar por</span><select className="field w-auto" value={group} onChange={(e) => setGroup(e.target.value as Group)}><option value="none">Nada</option><option value="assignee">Responsável</option><option value="epic">Epic</option><option value="priority">Prioridade</option></select></label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={subtasks} onChange={(e) => setSubtasks(e.target.checked)} />Subtarefas</label>
      </div>
      <DndContext id="quadro" {...dnd.context} accessibility={{ announcements }}>
        <div className="-mx-4 flex-1 overflow-x-auto px-4 pb-2 sm:-mx-7 sm:px-7">
          <div className="flex min-w-max flex-col gap-3" style={{ minWidth: project.statuses.length * 262 }}>
            {groups.length === 0 && <Empty title="Nada com esses filtros" text="Ajuste ou limpe os filtros para ver as tarefas." />}
            {groups.map((g) => (
              <section key={g.id || "sem"}>
                {group !== "none" && <button type="button" aria-expanded={!closed.includes(g.id)} className="mb-1.5 flex h-9 items-center gap-1.5 rounded-full pr-3 font-semibold hover:bg-tint" onClick={() => setClosed((c) => (c.includes(g.id) ? c.filter((x) => x !== g.id) : [...c, g.id]))}>{closed.includes(g.id) ? <ChevronRight size={16} /> : <ChevronDown size={16} />}{g.label}</button>}
                {!closed.includes(g.id) && <div className="flex gap-3">{project.statuses.map((s) => (
                  <Column key={s.id} id={`${g.id}|${s.id}`} status={s} project={project} ids={dnd.lists[`${g.id}|${s.id}`] ?? []} byId={byId} onOpen={open} editable={editable} compact={group !== "none"}
                    total={shown.filter((i) => i.statusId === s.id).length} sprintId={sprint?.id} />
                ))}</div>}
              </section>
            ))}
          </div>
        </div>
        <DragOverlay>{active && <CardBody issue={active} project={project} epic={byId.get(active.epicId ?? "")} lifted />}</DragOverlay>
      </DndContext>
    </div>
  );
}

function Column({ id, status, project, ids, byId, onOpen, editable, compact, total, sprintId }: { id: string; status: Status; project: ProjectDetail; ids: string[]; byId: Map<string, IssueCard>; onOpen: (k: string) => void; editable: boolean; compact: boolean; total: number; sprintId?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: `list:${id}` });
  const doing = project.statuses.filter((s) => s.category === "DOING");
  const over = status.wipLimit !== null && total > status.wipLimit;
  return (
    <div ref={setNodeRef} data-column={status.name} className={clsx("flex w-[250px] flex-1 flex-col rounded-2xl bg-ground", compact ? "min-h-20" : "min-h-[52vh]", isOver && "ring-2 ring-ion", over && "bg-ember!")}>
      <h2 className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5 text-[15px]">{status.name}<span className={clsx("font-normal", over ? "text-alert" : "text-soft")}>{total}{status.wipLimit !== null && ` de ${status.wipLimit} no máximo`}</span></h2>
      <StatusLine shape={shapesOf(project.statuses).get(status.id)!} step={doing.length > 1 ? (doing.indexOf(status) + 1) / doing.length : 0.5} className="mx-4 mb-3" />
      <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((i) => byId.get(i)).filter((i): i is IssueCard => !!i).map((i) => <SortableCard key={i.id} issue={i} project={project} epic={byId.get(i.epicId ?? "")} onOpen={onOpen} disabled={!editable} />)}
        </SortableContext>
        {editable && !compact && <QuickCreate projectKey={project.key} extra={{ statusId: status.id, sprintId: sprintId ?? null }} label={`Criar em ${status.name}`} />}
      </div>
    </div>
  );
}

export function QuickCreate({ projectKey, extra, label }: { projectKey: string; extra: object; label: string }) {
  const [text, setText] = useState<string | null>(null);
  const create = useAction((title: string) => api("POST", `/projects/${projectKey}/issues`, { title, type: "TASK", ...extra }), { onSuccess: () => setText("") });
  if (text === null) return <button type="button" aria-label={label} onClick={() => setText("")} className="flex h-10 items-center gap-2 rounded-full px-3.5 font-medium text-soft hover:bg-tint hover:text-ink"><Plus size={16} />Criar tarefa</button>;
  return (
    <form className="rounded-lg bg-card p-3 ring-2 ring-ion" onSubmit={(e) => { e.preventDefault(); if (text.trim()) create.mutate(text.trim()); }}>
      <input autoFocus aria-label="Título da nova tarefa" className="w-full outline-none" placeholder="O que precisa ser feito?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setText(null)} />
      <div className="mt-3 flex gap-2"><Button type="submit" variant="primary" className="h-9" loading={create.isPending} disabled={!text.trim()}>Criar</Button><Button className="h-9" onClick={() => setText(null)}>Fechar</Button></div>
    </form>
  );
}
