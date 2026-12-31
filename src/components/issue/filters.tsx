"use client";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/kit";
import { PriorityIcon, TypeIcon } from "@/components/ui/marks";
import { MultiFilter } from "@/components/ui/menu";
import { PRIORITIES, PRIORITY_LABEL, TYPE_LABEL, type IssueTypeName } from "@/lib/labels";
import type { IssueCard, ProjectDetail } from "@/lib/types";

const START = { text: "", people: [] as string[], priorities: [] as string[], epics: [] as string[], types: [] as string[] };

export function useIssueFilter(project: ProjectDetail, issues: IssueCard[] | undefined) {
  const [f, setF] = useState(START);
  const active = !!f.text || [f.people, f.priorities, f.epics, f.types].some((x) => x.length);
  const matches = useMemo(() => {
    const text = f.text.trim().toLowerCase();
    return (i: IssueCard) =>
      (!text || i.title.toLowerCase().includes(text) || i.key.toLowerCase().includes(text) || i.labels.some((l) => l.toLowerCase().includes(text))) &&
      (!f.people.length || f.people.includes(i.assigneeId ?? "none")) && (!f.priorities.length || f.priorities.includes(i.priority)) &&
      (!f.epics.length || f.epics.includes(i.epicId ?? "none")) && (!f.types.length || f.types.includes(i.type));
  }, [f]);
  const epics = issues?.filter((i) => i.type === "EPIC") ?? [];
  const bar = (
    <div className="flex flex-wrap items-center gap-2" role="search" aria-label="Filtrar tarefas">
      <input type="search" aria-label="Filtrar por texto" placeholder="Filtrar nesta tela" className="field w-44" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
      <MultiFilter label="Responsável" value={f.people} onChange={(people) => setF({ ...f, people })} options={[...project.people.map((p) => ({ id: p.id, label: p.name, icon: <Avatar person={p} size={20} /> })), { id: "none", label: "Sem responsável" }]} />
      <MultiFilter label="Prioridade" value={f.priorities} onChange={(priorities) => setF({ ...f, priorities })} options={PRIORITIES.map((p) => ({ id: p, label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} /> }))} />
      <MultiFilter label="Epic" value={f.epics} onChange={(e) => setF({ ...f, epics: e })} options={[...epics.map((e) => ({ id: e.id, label: e.title })), { id: "none", label: "Sem epic" }]} />
      <MultiFilter label="Tipo" value={f.types} onChange={(types) => setF({ ...f, types })} options={(["STORY", "TASK", "BUG", "SUBTASK"] as IssueTypeName[]).map((t) => ({ id: t, label: TYPE_LABEL[t], icon: <TypeIcon type={t} /> }))} />
      {active && <button type="button" className="h-10 rounded-full px-3 font-medium text-ion hover:bg-tint" onClick={() => setF(START)}>Limpar filtros</button>}
    </div>
  );
  return { bar, matches, active };
}
