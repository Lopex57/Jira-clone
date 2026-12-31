"use client";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { Ban, ListTree, MessageSquare, Paperclip } from "lucide-react";
import { Avatar } from "@/components/ui/kit";
import { PriorityIcon, TypeIcon } from "@/components/ui/marks";
import { addDays, formatDay, localDay } from "@/lib/dates";
import type { IssueCard, ProjectDetail } from "@/lib/types";

export function DueBadge({ issue, done }: { issue: { dueDate: string | null }; done: boolean }) {
  if (!issue.dueDate) return null;
  const late = !done && issue.dueDate < localDay();
  const soon = !done && (issue.dueDate === localDay() ? "Vence hoje" : issue.dueDate === addDays(localDay(), 1) ? "Vence amanhã" : "");
  return <span className={clsx("inline-block rounded-full px-2.5 py-0.5 text-[13px] whitespace-nowrap", late || soon ? "bg-ember font-semibold text-alert" : "bg-ground text-soft")}>{late ? `Atrasada, ${formatDay(issue.dueDate)}` : soon || formatDay(issue.dueDate)}</span>;
}

export function CardBody({ issue, project, epic, lifted }: { issue: IssueCard; project: ProjectDetail; epic?: IssueCard; lifted?: boolean }) {
  const done = project.statuses.find((s) => s.id === issue.statusId)?.category === "DONE";
  return (
    <div className={clsx("rounded-lg bg-card p-3.5 text-left", lifted ? "rotate-1 shadow-xl ring-2 ring-ion" : "hover:ring-2 hover:ring-edge")}>
      <p className="leading-snug font-medium break-words">{issue.title}</p>
      {(epic || issue.dueDate || issue.labels.length > 0) && <div className="mt-2 flex flex-wrap gap-1">{epic && <span className="max-w-full truncate rounded-full bg-tint px-2.5 py-0.5 text-[13px] font-medium text-ink">{epic.title}</span>}<DueBadge issue={issue} done={done} />{issue.labels.slice(0, 3).map((l) => <span key={l} className="rounded-full bg-ground px-2.5 py-0.5 text-[13px]">{l}</span>)}</div>}
      <div className="mt-3 flex items-center gap-2 text-[13px] text-soft">
        <TypeIcon type={issue.type} /><span className={clsx("font-medium whitespace-nowrap", done && "line-through")}>{issue.key}</span><PriorityIcon priority={issue.priority} />
        {issue.blockedByIds.length > 0 && <span title="Bloqueada por outra tarefa"><Ban size={13} className="text-alert" aria-label="Bloqueada" /></span>}
        {issue.subtasks > 0 && <span title="Subtarefas" className="flex items-center gap-0.5"><ListTree size={13} aria-label="Subtarefas" />{issue.subtasks}</span>}
        {issue.comments > 0 && <span title="Comentários" className="flex items-center gap-0.5"><MessageSquare size={13} aria-label="Comentários" />{issue.comments}</span>}
        {issue.attachments > 0 && <span title="Anexos" className="flex items-center gap-0.5"><Paperclip size={13} aria-label="Anexos" />{issue.attachments}</span>}
        <span className="ml-auto flex items-center gap-1.5">{issue.storyPoints !== null && <span title="Story points" className="min-w-6 rounded-full bg-ground px-1.5 py-0.5 text-center font-semibold text-ink">{issue.storyPoints}</span>}<Avatar person={project.people.find((p) => p.id === issue.assigneeId)} size={28} /></span>
      </div>
    </div>
  );
}

export function SortableCard({ issue, project, epic, onOpen, disabled }: { issue: IssueCard; project: ProjectDetail; epic?: IssueCard; onOpen: (key: string) => void; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: issue.id, disabled });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} {...attributes} {...listeners} role="button" tabIndex={0} aria-label={`${issue.key} ${issue.title}`} data-card={issue.key}
      className={clsx("cursor-pointer touch-manipulation rounded-lg", isDragging && "opacity-35")} onClick={() => onOpen(issue.key)}
      onKeyDown={(e) => { if (e.key === "Enter") return e.preventDefault(), onOpen(issue.key); listeners?.onKeyDown?.(e); }}>
      <CardBody issue={issue} project={project} epic={epic} />
    </div>
  );
}
