"use client";
import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { ChevronDown, ChevronRight, Ellipsis, GripVertical, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { QuickCreate } from "@/components/board/board";
import { DueBadge } from "@/components/board/card";
import { useIssueFilter } from "@/components/issue/filters";
import { Avatar, Button, Confirm, Skeleton } from "@/components/ui/kit";
import { PriorityIcon, shapesOf, StatusChip, TypeIcon, Weave } from "@/components/ui/marks";
import { Menu } from "@/components/ui/menu";
import { useAction, useIssues, useMoveIssue } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { announcements, neighbours, useListsDnd, type Lists } from "@/hooks/use-lists-dnd";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import type { IssueCard, ProjectDetail, Sprint } from "@/lib/types";
import { CompleteSprint, SprintForm } from "./sprint-dialogs";

export function Backlog({ project }: { project: ProjectDetail }) {
  const { data: all } = useIssues(project.key);
  const { open } = useIssueParam();
  const move = useMoveIssue(project.key);
  const filter = useIssueFilter(project, all);
  const [dialog, setDialog] = useState<{ kind: "edit" | "start" | "complete" | "delete"; sprint: Sprint } | null>(null);
  const sprints = project.sprints.filter((s) => s.state !== "COMPLETED").sort((a, b) => (a.state === "ACTIVE" ? -1 : b.state === "ACTIVE" ? 1 : 0));
  const done = useMemo(() => new Set(project.statuses.filter((s) => s.category === "DONE").map((s) => s.id)), [project.statuses]);
  const byId = useMemo(() => new Map((all ?? []).map((i) => [i.id, i])), [all]);
  const lists: Lists = Object.fromEntries([...sprints.map((s) => [s.id, []]), ["backlog", []]]);
  for (const i of all ?? []) if (i.type !== "EPIC" && i.type !== "SUBTASK" && (i.sprintId || !done.has(i.statusId)) && filter.matches(i)) lists[i.sprintId ?? "backlog"]?.push(i.id);
  const dnd = useListsDnd(lists, (id, _f, to, order) => move.mutate({ issue: byId.get(id)!, patch: { sprintId: to === "backlog" ? null : to }, order, ...neighbours(order, id) }));
  const create = useAction(() => api("POST", `/projects/${project.key}/sprints`, {}), { success: "Sprint criado" });
  const remove = useAction((id: string) => api("DELETE", `/sprints/${id}`), { success: "Sprint excluído", onSuccess: () => setDialog(null) });
  if (!all) return <Skeleton className="h-96" />;
  const manage = can(project.role, "sprint.manage") && !project.archived;
  const editable = can(project.role, "issue.edit") && !project.archived;
  const active = dnd.activeId ? byId.get(dnd.activeId) : undefined;
  const section = (id: string, sprint?: Sprint) => {
    // Totais do sprint inteiro, mesmo com filtro ligado.
    const full = all.filter((i) => (i.sprintId ?? "backlog") === id && i.type !== "EPIC" && i.type !== "SUBTASK" && (sprint || !done.has(i.statusId)));
    return (
      <Section key={id} id={id} title={sprint?.name ?? "Backlog"} sprint={sprint} issues={(dnd.lists[id] ?? []).map((x) => byId.get(x)!).filter(Boolean)} full={full} project={project} byId={byId} editable={editable} onOpen={open} filtered={filter.active}
        actions={sprint && manage ? <>
          {sprint.state === "ACTIVE" ? <Button onClick={() => setDialog({ kind: "complete", sprint })}>Concluir sprint</Button> : <Button disabled={!full.length || sprints.some((s) => s.state === "ACTIVE")} title={sprints.some((s) => s.state === "ACTIVE") ? "Conclua o sprint ativo antes" : undefined} onClick={() => setDialog({ kind: "start", sprint })}>Iniciar sprint</Button>}
          <Menu trigger={<Button variant="ghost" icon={Ellipsis} aria-label={`Ações de ${sprint.name}`} />} items={[{ label: "Editar sprint", icon: Pencil, onSelect: () => setDialog({ kind: "edit", sprint }) }, sprint.state === "PLANNED" && { label: "Excluir sprint", icon: Trash2, danger: true, onSelect: () => setDialog({ kind: "delete", sprint }) }]} />
        </> : !sprint && manage ? <Button loading={create.isPending} onClick={() => create.mutate()}>Criar sprint</Button> : null} />
    );
  };
  return (
    <div className="space-y-4">
      {filter.bar}
      <DndContext id="backlog" {...dnd.context} accessibility={{ announcements }}>
        {sprints.map((s) => section(s.id, s))}{section("backlog")}
        <DragOverlay>{active && <div className="rounded-lg bg-card px-4 py-3 shadow-xl ring-2 ring-ion"><span className="mr-2 text-soft">{active.key}</span>{active.title}</div>}</DragOverlay>
      </DndContext>
      {dialog?.kind === "complete" && <CompleteSprint project={project} sprint={dialog.sprint} onClose={() => setDialog(null)} />}
      {(dialog?.kind === "edit" || dialog?.kind === "start") && <SprintForm sprint={dialog.sprint} start={dialog.kind === "start"} onClose={() => setDialog(null)} />}
      <Confirm open={dialog?.kind === "delete"} title={`Excluir ${dialog?.sprint.name}`} text="As tarefas do sprint voltam para o backlog." action="Excluir sprint" loading={remove.isPending} onClose={() => setDialog(null)} onConfirm={() => remove.mutate(dialog!.sprint.id)} />
    </div>
  );
}

function Section({ id, title, sprint, issues, full, project, byId, editable, onOpen, actions, filtered }: { id: string; title: string; sprint?: Sprint; issues: IssueCard[]; full: IssueCard[]; project: ProjectDetail; byId: Map<string, IssueCard>; editable: boolean; onOpen: (k: string) => void; actions: React.ReactNode; filtered: boolean }) {
  const [closed, setClosed] = useState(false);
  const { setNodeRef, isOver } = useDroppable({ id: `list:${id}` });
  const shapes = shapesOf(project.statuses);
  const points = full.reduce((t, i) => t + (i.storyPoints ?? 0), 0);
  return (
    <section ref={setNodeRef} data-list={title} className={clsx("rounded-2xl bg-ground p-2", isOver && "ring-2 ring-ion")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 pr-1 pl-2">
        <button type="button" aria-expanded={!closed} onClick={() => setClosed(!closed)} className="flex h-10 items-center gap-1.5 rounded-full pr-3 hover:bg-tint"><span>{closed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}</span><h2>{title}</h2></button>
        {sprint && <span className="text-soft">{sprint.startDate ? `${formatDay(sprint.startDate)} a ${formatDay(sprint.endDate)}` : "Sem datas"}{sprint.state === "ACTIVE" ? ", ativo" : ", planejado"}</span>}
        <span className="text-soft">{full.length} {full.length === 1 ? "tarefa" : "tarefas"}, {points} {points === 1 ? "ponto" : "pontos"}</span>
        <div className="ml-auto flex gap-2">{actions}</div>
      </div>
      {sprint?.goal && <p className="px-8 pb-2 text-soft">{sprint.goal}</p>}
      {sprint && full.length > 0 && <div className="px-3 pt-1 pb-3"><Weave threads={full.map((i) => shapes.get(i.statusId)!)} height={8} /></div>}
      {!closed && <>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
          <SortableContext items={issues.map((i) => i.id)} strategy={verticalListSortingStrategy}>{issues.map((i) => <Line key={i.id} issue={i} project={project} epic={byId.get(i.epicId ?? "")} editable={editable} onOpen={onOpen} />)}</SortableContext>
          {!issues.length && <p className="p-5 text-center text-soft">{filtered && full.length ? "Nada com esses filtros." : sprint ? "Arraste tarefas do backlog para planejar este sprint." : "O backlog está vazio."}</p>}
        </div>
        {editable && <div className="mt-1.5"><QuickCreate projectKey={project.key} extra={{ sprintId: sprint?.id ?? null }} label={`Criar em ${title}`} /></div>}
      </>}
    </section>
  );
}

function Line({ issue, project, epic, editable, onOpen }: { issue: IssueCard; project: ProjectDetail; epic?: IssueCard; editable: boolean; onOpen: (k: string) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: issue.id, disabled: !editable });
  const status = project.statuses.find((s) => s.id === issue.statusId)!;
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-card={issue.key} className={clsx("flex min-h-12 items-center gap-2.5 rounded-lg bg-card py-1.5 pr-3 pl-2 hover:ring-2 hover:ring-edge", isDragging && "opacity-35")}>
      {editable && <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Mover ${issue.key}`} className="cursor-grab touch-none text-edge hover:text-ink"><GripVertical size={16} /></button>}
      <TypeIcon type={issue.type} />
      <button type="button" onClick={() => onOpen(issue.key)} className="flex min-w-0 flex-1 flex-col text-left sm:flex-row sm:gap-1 hover:underline"><span className={clsx("w-16 shrink-0 text-soft max-sm:text-[13px]", status.category === "DONE" && "line-through")}>{issue.key}</span><span className="line-clamp-2 leading-snug font-medium sm:block sm:truncate">{issue.title}</span></button>
      {epic && <span className="hidden max-w-44 truncate rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-ink xl:inline">{epic.title}</span>}
      <span className="hidden w-38 text-right sm:inline"><DueBadge issue={issue} done={status.category === "DONE"} /></span>
      <span className="hidden w-32 md:inline"><StatusChip {...status} shape={shapesOf(project.statuses).get(status.id)} /></span><PriorityIcon priority={issue.priority} />
      <span title="Story points" className="w-8 rounded-full bg-ground text-center text-[13px] leading-6 font-semibold">{issue.storyPoints ?? "-"}</span>
      <Avatar person={project.people.find((p) => p.id === issue.assigneeId)} size={28} />
    </div>
  );
}
