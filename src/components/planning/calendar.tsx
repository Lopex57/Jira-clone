"use client";
import { DndContext, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { useIssueFilter } from "@/components/issue/filters";
import { Avatar, Button, IconButton, Skeleton } from "@/components/ui/kit";
import { TypeIcon } from "@/components/ui/marks";
import { useIssues, useMoveIssue } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { addDays, dayRange, formatDay, fromDay, localDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import type { IssueCard, ProjectDetail } from "@/lib/types";
import { useUi } from "@/store/ui";

const weekStart = (d: string) => addDays(d, -((fromDay(d).getUTCDay() + 6) % 7));

export function Calendar({ project }: { project: ProjectDetail }) {
  const { data: issues } = useIssues(project.key);
  const { open } = useIssueParam();
  const move = useMoveIssue(project.key);
  const filter = useIssueFilter(project, issues);
  const [mode, setMode] = useState<"mes" | "semana">("mes");
  const [anchor, setAnchor] = useState(localDay());
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }));
  if (!issues) return <Skeleton className="h-[70vh]" />;
  const month = anchor.slice(0, 7);
  const first = `${month}-01`;
  const start = weekStart(mode === "mes" ? first : anchor);
  const lastOfMonth = addDays(`${addDays(first, 32).slice(0, 7)}-01`, -1);
  const days = dayRange(start, addDays(mode === "mes" ? weekStart(lastOfMonth) : start, 6));
  const step = (n: number) => setAnchor(mode === "semana" ? addDays(anchor, n * 7) : n > 0 ? addDays(lastOfMonth, 1) : `${addDays(first, -1).slice(0, 7)}-01`);
  const editable = can(project.role, "issue.edit") && !project.archived;
  const dated = issues.filter((i) => i.dueDate && filter.matches(i));
  const done = new Set(project.statuses.filter((s) => s.category === "DONE").map((s) => s.id));
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <IconButton label="Anterior" icon={ChevronLeft} onClick={() => step(-1)} /><Button onClick={() => setAnchor(localDay())}>Hoje</Button><IconButton label="Próximo" icon={ChevronRight} onClick={() => step(1)} />
        <h2 className="min-w-44 text-lg first-letter:uppercase" aria-live="polite">{mode === "mes" ? formatDay(first, { month: "long", year: "numeric" }) : `${formatDay(days[0])} a ${formatDay(days[6])}`}</h2>
        <div role="group" aria-label="Visualização" className="flex overflow-hidden rounded-md border sm:ml-auto">{([["mes", "Mês"], ["semana", "Semana"]] as const).map(([m, l]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={clsx("h-8 px-3", mode === m ? "bg-plum text-white" : "hover:bg-wash")}>{l}</button>)}</div>
      </div>
      {filter.bar}
      <DndContext id="calendario" sensors={sensors} onDragEnd={({ active, over }) => {
        const issue = issues.find((i) => i.id === active.id);
        if (!issue || !over || over.id === issue.dueDate) return;
        const day = String(over.id);
        move.mutate({ issue, patch: { dueDate: day, ...(issue.startDate && issue.startDate > day ? { startDate: day } : {}) } });
      }}>
        <div className="overflow-x-auto"><div className="grid min-w-[700px] grid-cols-7 overflow-hidden rounded-lg border">
          {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => <div key={d} className="border-b bg-wash px-2 py-1.5 text-soft">{d}</div>)}
          {days.map((d) => <Day key={d} day={d} tall={mode === "semana"} dim={mode === "mes" && !d.startsWith(month)} editable={editable} issues={dated.filter((i) => i.dueDate === d)} project={project} done={done} onOpen={open} />)}
        </div></div>
      </DndContext>
    </div>
  );
}

function Day({ day, tall, dim, editable, issues, project, done, onOpen }: { day: string; tall: boolean; dim: boolean; editable: boolean; issues: IssueCard[]; project: ProjectDetail; done: Set<string>; onOpen: (k: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  const set = useUi((s) => s.set);
  const [all, setAll] = useState(false);
  const limit = tall || all ? 99 : 3;
  const today = day === localDay();
  return (
    <div ref={setNodeRef} data-day={day} className={clsx("group min-w-0 space-y-1 border-r border-b p-1 nth-[7n]:border-r-0", tall ? "min-h-[55vh]" : "min-h-28", dim && "bg-[#fbfafc]", isOver && "bg-plum-wash!")}>
      <div className="flex h-6 items-center justify-between"><span className={clsx("grid size-6 place-items-center rounded-full text-[13px]", today ? "bg-plum font-semibold text-white" : dim && "text-[#8a8295]")}>{Number(day.slice(8))}</span>{editable && <button type="button" aria-label={`Criar tarefa para ${formatDay(day)}`} className="grid size-6 place-items-center rounded-sm opacity-0 group-hover:opacity-100 hover:bg-panel focus:opacity-100" onClick={() => set({ createIssue: { projectKey: project.key, dueDate: day } })}><Plus size={14} /></button>}</div>
      {issues.slice(0, limit).map((i) => <Chip key={i.id} issue={i} project={project} done={done.has(i.statusId)} editable={editable} onOpen={onOpen} />)}
      {issues.length > limit && <button type="button" className="px-1 text-xs text-plum hover:underline" onClick={() => setAll(true)}>Mais {issues.length - limit}</button>}
    </div>
  );
}

function Chip({ issue, project, done, editable, onOpen }: { issue: IssueCard; project: ProjectDetail; done: boolean; editable: boolean; onOpen: (k: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: issue.id, disabled: !editable });
  const late = !done && issue.dueDate! < localDay();
  return (
    <button type="button" ref={setNodeRef} {...attributes} {...listeners} data-card={issue.key} title={`${issue.key} ${issue.title}`} onClick={() => onOpen(issue.key)} style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={clsx("flex w-full items-center gap-1 rounded-sm border bg-white px-1 py-0.5 text-left text-xs hover:border-[#a79fb3]", late && "border-rust/50 bg-[#fdf4f3]", isDragging && "relative z-30 shadow-lg")}>
      <TypeIcon type={issue.type} size={13} /><span className={clsx("flex-1 truncate", done && "text-soft line-through")}>{issue.title}</span><Avatar person={project.people.find((p) => p.id === issue.assigneeId)} size={16} />
    </button>
  );
}
