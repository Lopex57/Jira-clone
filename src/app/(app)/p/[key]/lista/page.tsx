"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { DueBadge } from "@/components/board/card";
import { useIssueFilter } from "@/components/issue/filters";
import { ProjectPage } from "@/components/layout/page";
import { Avatar, Empty, Skeleton } from "@/components/ui/kit";
import { PriorityIcon, StatusChip, TypeIcon } from "@/components/ui/marks";
import { useIssues } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/labels";
import type { IssueCard, ProjectDetail } from "@/lib/types";

export default function Page() {
  return <ProjectPage title="Lista de tarefas">{(p) => <List project={p} />}</ProjectPage>;
}
type Column = "number" | "title" | "status" | "priority" | "assignee" | "points" | "due" | "updated";
const COLUMNS: [Column, string, string][] = [["number", "Chave", ""], ["title", "Título", ""], ["status", "Status", ""], ["priority", "Prioridade", "hidden md:table-cell"], ["assignee", "Responsável", "hidden sm:table-cell"], ["points", "Pontos", "hidden lg:table-cell"], ["due", "Vencimento", "hidden md:table-cell"], ["updated", "Atualizada", "hidden xl:table-cell"]];

function List({ project }: { project: ProjectDetail }) {
  const { data: issues } = useIssues(project.key);
  const { open } = useIssueParam();
  const filter = useIssueFilter(project, issues);
  const [sort, setSort] = useState<{ by: Column; dir: 1 | -1 }>({ by: "number", dir: -1 });
  if (!issues) return <Skeleton className="h-96" />;
  const status = new Map(project.statuses.map((s) => [s.id, s]));
  const people = new Map(project.people.map((p) => [p.id, p]));
  const value = (i: IssueCard): string | number => ({ number: i.number, title: i.title.toLowerCase(), status: status.get(i.statusId)!.position, priority: PRIORITIES.indexOf(i.priority), assignee: people.get(i.assigneeId ?? "")?.name ?? "~", points: i.storyPoints ?? -1, due: i.dueDate ?? "9999", updated: i.updatedAt })[sort.by];
  const rows = issues.filter(filter.matches).sort((a, b) => (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0) * sort.dir);
  return (
    <div className="space-y-3">
      {filter.bar}
      <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left">
        <thead className="bg-ground"><tr>{COLUMNS.map(([id, label, cls]) => <th key={id} className={`px-3 py-2 font-medium ${cls}`} aria-sort={sort.by === id ? (sort.dir === 1 ? "ascending" : "descending") : undefined}><button type="button" className="flex items-center gap-1" onClick={() => setSort({ by: id, dir: sort.by === id ? (-sort.dir as 1 | -1) : 1 })}>{label}{sort.by === id && (sort.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}</button></th>)}</tr></thead>
        <tbody className="divide-y">{rows.map((i) => { const s = status.get(i.statusId)!; const person = people.get(i.assigneeId ?? ""); return (
          <tr key={i.id} className="hover:bg-tint">
            <td className="px-3 py-2 whitespace-nowrap"><span className="flex items-center gap-2"><TypeIcon type={i.type} />{i.key}</span></td>
            <td className="max-w-md px-3 py-2"><button type="button" className="block w-full truncate text-left hover:underline" onClick={() => open(i.key)}>{i.title}</button></td>
            <td className="px-3 py-2"><StatusChip {...s} /></td>
            <td className="hidden px-3 py-2 md:table-cell"><span className="flex items-center gap-1.5"><PriorityIcon priority={i.priority} />{PRIORITY_LABEL[i.priority]}</span></td>
            <td className="hidden px-3 py-2 sm:table-cell"><span className="flex items-center gap-1.5"><Avatar person={person} size={22} /><span className="hidden truncate lg:inline">{person?.name}</span></span></td>
            <td className="hidden px-3 py-2 tabular-nums lg:table-cell">{i.storyPoints ?? ""}</td><td className="hidden px-3 py-2 md:table-cell"><DueBadge issue={i} done={s.category === "DONE"} /></td>
            <td className="hidden px-3 py-2 whitespace-nowrap text-soft xl:table-cell">{new Date(i.updatedAt).toLocaleDateString("pt-BR")}</td>
          </tr>); })}</tbody>
      </table>{!rows.length && <Empty title="Nenhuma tarefa" text={filter.active ? "Nada corresponde aos filtros." : "Use o botão Criar para registrar a primeira."} />}</div>
      <p className="text-soft">{rows.length} de {issues.length} tarefas</p>
    </div>
  );
}
