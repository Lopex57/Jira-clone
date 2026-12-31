"use client";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import Link from "next/link";
import { ActivityList } from "@/components/issue/activity";
import { ProjectPage } from "@/components/layout/page";
import { Ranking, Figure } from "@/components/reports/charts";
import { Avatar, IconButton, Skeleton } from "@/components/ui/kit";
import { Weave } from "@/components/ui/marks";
import { useAction, useIssues } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { formatDay, localDay } from "@/lib/dates";
import { CATEGORY_COLOR } from "@/lib/labels";
import { ROLE_LABEL } from "@/lib/permissions";
import type { Activity, ProjectDetail } from "@/lib/types";

export default function Page() {
  const favorite = useAction((p: ProjectDetail) => api("PUT", `/projects/${p.key}/favorite`, { favorite: !p.favorite }));
  return <ProjectPage title="Resumo" actions={(p) => <IconButton label={p.favorite ? "Remover dos favoritos" : "Favoritar"} aria-pressed={p.favorite} onClick={() => favorite.mutate(p)}><Star size={18} fill={p.favorite ? "var(--ion)" : "none"} color={p.favorite ? "var(--ion)" : "var(--edge)"} /></IconButton>}>{(p) => <Summary project={p} />}</ProjectPage>;
}

function Summary({ project }: { project: ProjectDetail }) {
  const { data: issues } = useIssues(project.key);
  const { open } = useIssueParam();
  const { data: activity } = useQuery({ queryKey: ["activity", project.key], queryFn: () => api<Activity[]>("GET", `/projects/${project.key}/activity`) });
  if (!issues) return <Skeleton className="h-96" />;
  const category = new Map(project.statuses.map((s) => [s.id, s.category]));
  const work = issues.filter((i) => i.type !== "EPIC");
  const openIssues = work.filter((i) => category.get(i.statusId) !== "DONE");
  const late = openIssues.filter((i) => i.dueDate && i.dueDate < localDay()).length;
  const sprint = project.sprints.find((s) => s.state === "ACTIVE");
  const epics = issues.filter((i) => i.type === "EPIC");
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0 space-y-4">
        {project.description && <p className="max-w-prose text-[15px]">{project.description}</p>}
        <p className="text-soft"><strong className="font-semibold text-ink">{openIssues.length} tarefas em aberto</strong>, {work.length - openIssues.length} concluídas{late > 0 && <>, <span className="font-semibold text-alert">{late} atrasadas</span></>}.{project.methodology && ` ${project.methodology}.`}</p>
        {sprint && <section className="panel p-4"><div className="mb-2 flex justify-between gap-2"><h2>{sprint.name}</h2><Link href={`/p/${project.key}/quadro`} className="text-ion hover:underline">Abrir quadro</Link></div>{sprint.goal && <p className="mb-3">{sprint.goal}</p>}<Weave threads={work.filter((i) => i.sprintId === sprint.id && i.type !== "SUBTASK").map((i) => category.get(i.statusId)!)} height={26} /><p className="mt-1.5 text-[13px] text-soft">Termina em {formatDay(sprint.endDate, { day: "2-digit", month: "long" })}</p></section>}
        {epics.length > 0 && <section className="panel p-4"><h2 className="mb-3">Epics</h2><ul className="space-y-3">{epics.map((e) => { const inside = work.filter((i) => i.epicId === e.id); return <li key={e.id}><div className="mb-1 flex justify-between gap-2"><button type="button" className="truncate font-medium hover:underline" onClick={() => open(e.key)}>{e.title}</button><span className="shrink-0 text-soft">{inside.filter((i) => category.get(i.statusId) === "DONE").length} de {inside.length}</span></div><Weave height={8} threads={inside.map((i) => category.get(i.statusId)!)} /></li>; })}</ul></section>}
        <Figure title="Tarefas por status" note="Sem contar epics" height={Math.max(140, project.statuses.length * 40)} empty={!work.length}><Ranking data={project.statuses.map((s) => ({ name: s.name, value: work.filter((i) => i.statusId === s.id).length, color: CATEGORY_COLOR[s.category] }))} /></Figure>
        <section className="panel p-4"><h2 className="mb-3">Pessoas</h2><ul className="grid gap-3 sm:grid-cols-2">{project.people.map((p) => <li key={p.id} className="flex items-center gap-2.5"><Avatar person={p} size={30} /><div className="min-w-0"><p className="truncate font-medium">{p.name}</p><p className="truncate text-[13px] text-soft">{ROLE_LABEL[p.role]}{p.id === project.leadId && ", responsável"}</p></div></li>)}</ul></section>
      </div>
      <section className="panel p-4"><h2 className="mb-3">Atividades</h2>{!activity ? <Skeleton className="h-60" /> : <div className="max-h-[80vh] overflow-y-auto"><ActivityList items={activity} onOpen={open} /></div>}</section>
    </div>
  );
}
