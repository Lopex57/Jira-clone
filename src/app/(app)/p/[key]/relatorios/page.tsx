"use client";
import { useQuery } from "@tanstack/react-query";
import { Download, FileText } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ProjectPage } from "@/components/layout/page";
import { ProjectSwitch } from "@/components/layout/project-switch";
import { Areas, Columns, Figure, Lines, Ranking } from "@/components/reports/charts";
import { Button, ErrorState, PageSkeleton } from "@/components/ui/kit";
import { PRIORITY_COLOR, StatusChip, TypeIcon } from "@/components/ui/marks";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { addDays, formatDay, localDay } from "@/lib/dates";
import { exportCsv, exportPdf } from "@/lib/export";
import { CATEGORY_COLOR, PRIORITY_LABEL, TYPE_LABEL } from "@/lib/labels";
import type { PriorityName, ProjectDetail, ProjectReport, SprintReport } from "@/lib/types";

export default function Page() {
  return <ProjectPage title="Relatórios" actions={(p) => <ProjectSwitch current={p.key} />}>{(p) => <Reports key={p.id} project={p} />}</ProjectPage>;
}
const nf = (n: number | null) => (n === null ? "sem dados" : n.toLocaleString("pt-BR"));

function Reports({ project }: { project: ProjectDetail }) {
  const params = useSearchParams();
  const router = useRouter();
  const { open } = useIssueParam();
  const root = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ from: addDays(localDay(), -59), to: localDay() });
  const [printing, setPrinting] = useState(false);
  const valid = !!range.from && !!range.to && range.from <= range.to;
  const { data: r, error } = useQuery({ queryKey: ["report", project.id, range], enabled: valid, placeholderData: (old) => old, queryFn: () => api<ProjectReport>("GET", `/projects/${project.id}/reports?from=${range.from}&to=${range.to}`) });
  const sprintId = params.get("sprint") ?? r?.sprints[0]?.id;
  const { data: s } = useQuery({ queryKey: ["report", "sprint", sprintId], enabled: !!sprintId, queryFn: () => api<SprintReport>("GET", `/sprints/${sprintId}/report`) });
  if (error && !r) return <ErrorState error={error} />;
  if (!r) return <PageSkeleton />;
  const name = `relatorio-${project.key.toLowerCase()}-${range.to}`;
  const pdf = async () => {
    setPrinting(true);
    try {
      await exportPdf(name, `Relatório de ${project.name}`, `Período de ${formatDay(range.from)} a ${formatDay(range.to)}${s ? `. Sprint: ${s.sprint.name}` : ""}. Criadas: ${r.totals.created}. Resolvidas: ${r.totals.resolved}.`, root.current!);
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
    } finally {
      setPrinting(false);
    }
  };
  const items = (title: string, list: SprintReport["done"]) => list.length > 0 && <div><h3 className="mb-2 font-semibold">{title} ({list.length})</h3><ul className="rows p-0!">{list.map((i) => <li key={i.key} className="flex items-center min-h-11 gap-2.5 px-3 py-1"><TypeIcon type={i.type} /><button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => open(i.key)}><span className="mr-2 text-soft">{i.key}</span>{i.title}</button><span className="w-9 shrink-0 sm:w-30"><StatusChip name={i.status} category={i.category} /></span><span className="w-8 text-right tabular-nums">{i.points ?? "-"}</span></li>)}</ul></div>;
  return (
    <div ref={root} className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <label><span className="mb-1 block pl-1 text-sm font-semibold">De</span><input type="date" className="field w-auto" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label><span className="mb-1 block pl-1 text-sm font-semibold">Até</span><input type="date" className="field w-auto" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
        {[30, 60, 90].map((d) => <Button key={d} variant="ghost" onClick={() => setRange({ from: addDays(localDay(), 1 - d), to: localDay() })}>{d} dias</Button>)}
        <div className="flex gap-2 sm:ml-auto"><Button icon={Download} onClick={() => exportCsv(name, r, s)}>Exportar CSV</Button><Button icon={FileText} loading={printing} onClick={pdf}>Exportar PDF</Button></div>
      </div>
      {r.sprints.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-light!">Sprint</h2><select aria-label="Sprint do relatório" className="field w-auto" value={sprintId} onChange={(e) => router.replace(`?sprint=${e.target.value}`, { scroll: false })}>{r.sprints.map((x) => <option key={x.id} value={x.id}>{x.name}{x.state === "ACTIVE" ? " (ativo)" : ""}</option>)}</select>
            {s && <p className="text-soft">Planejado: {nf(s.sprint.committed)} pontos. {s.sprint.state === "COMPLETED" ? "Concluído" : "Concluído até agora"}: {nf(s.sprint.completed ?? s.done.reduce((t, i) => t + (i.points ?? 0), 0))}.</p>}</div>
          {s && <div className="grid gap-4 xl:grid-cols-2">
            <Figure title="Burndown" note="Pontos que faltam a cada dia"><Lines step data={s.burn} series={[{ key: "ideal", name: "Ritmo ideal", color: "var(--edge)", dashed: true }, { key: "remaining", name: "Restante", color: "var(--ion)" }]} /></Figure>
            <Figure title="Burnup" note="Pontos concluídos em relação ao escopo"><Lines step data={s.burn} series={[{ key: "scope", name: "Escopo", color: "var(--edge)", dashed: true }, { key: "done", name: "Concluído", color: "var(--done)" }]} /></Figure>
          </div>}
          {s && <div className="panel space-y-5 p-5"><h2>Relatório do sprint</h2>{s.sprint.goal && <p className="text-soft">Objetivo: {s.sprint.goal}</p>}{items("Concluídas", s.done)}{items(s.sprint.state === "COMPLETED" ? "Não concluídas" : "Em aberto", s.open)}{items("Removidas durante o sprint", s.removed)}</div>}
        </section>
      )}
      <section className="space-y-4">
        <div><h2 className="text-2xl font-light!">Projeto</h2><p className="text-soft">No período: {r.totals.created} criadas, {r.totals.resolved} resolvidas, tempo médio de conclusão de {r.totals.averageDays === null ? "sem dados" : `${nf(r.totals.averageDays)} dias`}.</p></div>
        <div className="grid gap-4 xl:grid-cols-2">
          {project.type === "SCRUM" && <Figure title="Velocidade" note="Pontos planejados e concluídos por sprint" empty={!r.velocity.length}><Columns data={r.velocity} x="name" series={[{ key: "committed", name: "Planejado", color: "var(--todo)" }, { key: "completed", name: "Concluído", color: "var(--done)" }]} /></Figure>}
          <Figure title="Fluxo cumulativo" note="Tarefas em cada etapa ao fim do dia"><Areas data={r.cumulativeFlow} series={(["DONE", "DOING", "TODO"] as const).map((c) => ({ key: c, name: { DONE: "Concluído", DOING: "Em andamento", TODO: "A fazer" }[c], color: CATEGORY_COLOR[c] }))} /></Figure>
          <Figure title="Criadas e resolvidas" note="Tarefas por dia" empty={!r.totals.created && !r.totals.resolved}><Columns data={r.createdVsResolved} x="day" series={[{ key: "created", name: "Criadas", color: "var(--todo)" }, { key: "resolved", name: "Resolvidas", color: "var(--done)" }]} /></Figure>
          <Figure title="Tempo médio de conclusão" note="Dias entre criação e conclusão, por tipo" empty={!r.leadTimeByType.length}><Ranking unit="Dias" data={r.leadTimeByType.map((x) => ({ ...x, name: TYPE_LABEL[x.name], color: "var(--ion)" }))} /></Figure>
          <Figure title="Tarefas por status" note="Tarefas criadas no período" empty={!r.totals.created}><Ranking data={r.byStatus.map((x) => ({ ...x, color: CATEGORY_COLOR[x.category] }))} /></Figure>
          <Figure title="Distribuição por prioridade" note="Tarefas criadas no período" empty={!r.totals.created}><Ranking data={r.byPriority.map((x) => ({ value: x.value, name: PRIORITY_LABEL[x.name as PriorityName], color: PRIORITY_COLOR[x.name as PriorityName] }))} /></Figure>
          <Figure title="Distribuição por responsável" note="Tarefas criadas no período" empty={!r.totals.created}><Ranking data={r.byAssignee.map((x) => ({ ...x, color: "var(--ion)" }))} /></Figure>
        </div>
      </section>
    </div>
  );
}
