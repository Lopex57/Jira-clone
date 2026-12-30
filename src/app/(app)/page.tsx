"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { DueBadge } from "@/components/board/card";
import { ActivityList } from "@/components/issue/activity";
import { PageHeader } from "@/components/layout/page";
import { Columns, Figure, Ranking } from "@/components/reports/charts";
import { Button, ErrorState, IconButton, PageSkeleton } from "@/components/ui/kit";
import { PRIORITY_COLOR, PriorityIcon, ProjectIcon, StatusChip, TypeIcon, Weave } from "@/components/ui/marks";
import { Popover } from "@/components/ui/menu";
import { useAction, useMe, useProjects } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { CATEGORY_COLOR, CATEGORY_LABEL, PRIORITY_LABEL } from "@/lib/labels";
import type { Dashboard, PriorityName } from "@/lib/types";

const WIDGETS = { mine: "Atribuídas a mim", sprints: "Sprints em andamento", upcoming: "Próximas entregas", productivity: "Produtividade", byCategory: "Tarefas por status", byPriority: "Prioridades em aberto", favorites: "Projetos favoritos", activity: "Atividades recentes" };
type Widget = keyof typeof WIDGETS;
const ALL = Object.keys(WIDGETS) as Widget[];

export default function Page() {
  const { data: me } = useMe();
  const { data: projects } = useProjects();
  const { open } = useIssueParam();
  const [projectId, setProjectId] = useState("");
  const [days, setDays] = useState(30);
  const { data, error } = useQuery({ queryKey: ["dashboard", projectId, days], placeholderData: (old) => old, refetchInterval: 60_000, queryFn: () => api<Dashboard>("GET", `/dashboard?days=${days}${projectId ? `&project=${projectId}` : ""}`) });
  const save = useAction((widgets: Widget[]) => api("PATCH", "/me", { prefs: { widgets } }));
  if (error && !data) return <ErrorState error={error} />;
  if (!data || !me) return <PageSkeleton />;
  const widgets = (save.isPending ? save.variables : (me.prefs.widgets as Widget[] | undefined)?.filter((w) => w in WIDGETS)) ?? ALL;
  const t = data.totals;
  const diff = t.throughput - t.previousThroughput;
  const stats: [string, number, string?][] = [["Projetos", t.projects], ["Tarefas", t.issues], ["Concluídas", t.done], ["Pendentes", t.open], ["Atrasadas", t.overdue, t.overdue ? "text-rust" : ""], ["Sprints ativos", t.sprints]];
  const list = (items: Dashboard["mine"], empty: string) => !items.length ? <p className="text-soft">{empty}</p> : <ul className="-mx-2">{items.map((i) => <li key={i.key}><button type="button" onClick={() => open(i.key)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-wash"><TypeIcon type={i.type} /><span className="shrink-0 text-soft">{i.key}</span><span className="min-w-0 flex-1 truncate">{i.title}</span><DueBadge issue={i} done={false} /><span className="hidden sm:inline"><StatusChip name={i.status} category={i.category} /></span><PriorityIcon priority={i.priority} /></button></li>)}</ul>;
  const box = (w: Widget, body: ReactNode) => <section className="panel min-w-0 p-4"><h2 className="mb-3">{WIDGETS[w]}</h2>{body}</section>;
  const favorites = projects?.filter((p) => p.favorite) ?? [];
  const render: Record<Widget, () => ReactNode> = {
    mine: () => box("mine", list(data.mine, "Nenhuma tarefa em aberto para você.")),
    upcoming: () => box("upcoming", list(data.upcoming, "Nada vence nos próximos 14 dias.")),
    sprints: () => box("sprints", data.sprints.length ? <ul className="space-y-4">{data.sprints.map((s) => <li key={s.id}><Link href={`/p/${s.project.key}/quadro`} className="mb-1.5 flex justify-between gap-2 hover:underline"><span className="truncate font-medium">{s.name}, {s.project.name}</span><span className="shrink-0 text-soft">até {formatDay(s.endDate)}</span></Link><Weave threads={s.threads} height={22} /><p className="mt-1 text-xs text-soft">{s.threads.filter((x) => x === "DONE").length} de {s.threads.length} concluídas</p></li>)}</ul> : <p className="text-soft">Nenhum sprint ativo.</p>),
    productivity: () => <Figure title={WIDGETS.productivity} note={`${t.throughput} tarefas concluídas em ${days} dias, ${diff === 0 ? "igual ao" : `${Math.abs(diff)} ${diff > 0 ? "a mais" : "a menos"} que no`} período anterior`} height={190} empty={!t.throughput}><Columns data={data.productivity} x="day" series={[{ key: "done", name: "Concluídas", color: "#2F8F6B" }]} /></Figure>,
    byCategory: () => <Figure title={WIDGETS.byCategory} note="Todas as tarefas do recorte" height={190} empty={!t.issues}><Ranking data={data.byCategory.map((c) => ({ value: c.value, name: CATEGORY_LABEL[c.name], color: CATEGORY_COLOR[c.name] }))} /></Figure>,
    byPriority: () => <Figure title={WIDGETS.byPriority} note="Tarefas ainda não concluídas" height={190} empty={!t.open}><Ranking data={data.byPriority.map((p) => ({ value: p.value, name: PRIORITY_LABEL[p.name as PriorityName], color: PRIORITY_COLOR[p.name as PriorityName] }))} /></Figure>,
    favorites: () => box("favorites", favorites.length ? <ul className="-mx-2">{favorites.map((p) => <li key={p.id}><Link href={`/p/${p.key}/resumo`} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-wash"><ProjectIcon {...p} /><span className="truncate font-medium">{p.name}</span><span className="ml-auto text-soft">{p.issueCount} tarefas</span></Link></li>)}</ul> : <p className="text-soft">Marque a estrela de um projeto para vê-lo aqui.</p>),
    activity: () => box("activity", data.activity.length ? <ActivityList items={data.activity} onOpen={open} /> : <p className="text-soft">Nenhuma atividade ainda.</p>),
  };
  const shift = (w: Widget, by: number) => {
    const next = [...widgets];
    const i = next.indexOf(w);
    [next[i], next[i + by]] = [next[i + by], next[i]];
    save.mutate(next);
  };
  return (
    <div className="pb-8">
      <PageHeader title="Visão geral" actions={<>
        <select aria-label="Projeto" className="field h-8 w-auto max-w-48 py-0" value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">Todos os projetos</option>{projects?.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select aria-label="Período" className="field h-8 w-auto py-0" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 14, 30, 90].map((d) => <option key={d} value={d}>{d} dias</option>)}</select>
        <Popover align="end" className="w-72 p-3" trigger={<Button icon={LayoutGrid}>Personalizar</Button>}>
          <ul>{[...widgets, ...ALL.filter((w) => !widgets.includes(w))].map((w) => { const on = widgets.includes(w); const i = widgets.indexOf(w); return <li key={w} className="flex h-8 items-center gap-1"><label className="flex flex-1 items-center gap-2"><input type="checkbox" className="accent-plum" checked={on} onChange={() => save.mutate(on ? widgets.filter((x) => x !== w) : [...widgets, w])} />{WIDGETS[w]}</label>{on && <><IconButton label={`Subir ${WIDGETS[w]}`} icon={ArrowUp} disabled={i === 0} className="h-6 w-6!" onClick={() => shift(w, -1)} /><IconButton label={`Descer ${WIDGETS[w]}`} icon={ArrowDown} disabled={i === widgets.length - 1} className="h-6 w-6!" onClick={() => shift(w, 1)} /></>}</li>; })}</ul>
        </Popover></>} />
      <div className="space-y-4 p-4 sm:px-6">
        <dl className="grid grid-cols-2 divide-line overflow-hidden rounded-lg border sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">{stats.map(([label, value, cls]) => <div key={label} className="flex items-baseline justify-between gap-2 px-4 py-3 lg:flex-col lg:justify-start lg:gap-0"><dt className="text-soft">{label}</dt><dd className={`text-xl font-semibold tabular-nums ${cls ?? ""}`}>{value}</dd></div>)}</dl>
        <div className="grid items-start gap-4 lg:grid-cols-2">{widgets.map((w) => <div key={w} className="min-w-0">{render[w]()}</div>)}</div>
      </div>
    </div>
  );
}
