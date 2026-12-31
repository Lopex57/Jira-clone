"use client";
import clsx from "clsx";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useIssueFilter } from "@/components/issue/filters";
import { Empty, Skeleton } from "@/components/ui/kit";
import { TypeIcon } from "@/components/ui/marks";
import { useIssues, useMoveIssue } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { addDays, diffDays, formatDay, localDay } from "@/lib/dates";
import { CATEGORY_COLOR } from "@/lib/labels";
import { can } from "@/lib/permissions";
import type { IssueCard, ProjectDetail } from "@/lib/types";

const ZOOM = { semanas: 26, meses: 9, trimestres: 3.6 } as const;
const ROW = 38;
type Drag = { id: string; mode: "move" | "start" | "end"; x: number; days: number; start: string; end: string };

export function Timeline({ project }: { project: ProjectDetail }) {
  const { data: issues } = useIssues(project.key);
  const { open } = useIssueParam();
  const move = useMoveIssue(project.key);
  const filter = useIssueFilter(project, issues);
  const [zoom, setZoom] = useState<keyof typeof ZOOM>("meses");
  const [closed, setClosed] = useState<string[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const px = ZOOM[zoom];
  const today = localDay();
  const editable = can(project.role, "issue.edit") && !project.archived;
  const category = new Map(project.statuses.map((s) => [s.id, s.category]));

  const rows = useMemo(() => {
    const list = issues ?? [];
    const out: { issue: IssueCard; children: IssueCard[]; depth: number }[] = [];
    const hit = (i: IssueCard) => filter.matches(i);
    for (const epic of list.filter((i) => i.type === "EPIC")) {
      const children = list.filter((i) => i.epicId === epic.id);
      const visible = children.filter(hit);
      if (filter.active && !visible.length && !hit(epic)) continue;
      out.push({ issue: epic, children, depth: 0 });
      if (!closed.includes(epic.id)) out.push(...visible.map((issue) => ({ issue, children: [], depth: 1 })));
    }
    out.push(...list.filter((i) => i.type !== "EPIC" && i.type !== "SUBTASK" && !i.epicId && (i.startDate || i.dueDate) && hit(i)).map((issue) => ({ issue, children: [], depth: 0 })));
    return out;
  }, [issues, closed, filter.matches, filter.active]);

  const [min, max] = useMemo(() => {
    const dates = (issues ?? []).flatMap((i) => [i.startDate, i.dueDate]).filter((d): d is string => !!d);
    const lo = [today, ...dates].reduce((a, b) => (a < b ? a : b));
    const hi = [today, ...dates].reduce((a, b) => (a > b ? a : b));
    return [`${addDays(lo, -14).slice(0, 7)}-01`, addDays(hi, 60)];
  }, [issues, today]);
  useEffect(() => { scroller.current?.scrollTo({ left: diffDays(min, `${addDays(today, -14).slice(0, 7)}-01`) * px }); }, [px, min, today, !issues]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!issues) return <Skeleton className="h-96" />;
  const span = (i: IssueCard, children: IssueCard[]) => {
    let start = i.startDate ?? i.dueDate;
    let end = i.dueDate ?? i.startDate;
    if (!start && children.length) {
      const dates = children.flatMap((c) => [c.startDate, c.dueDate]).filter((d): d is string => !!d).sort();
      [start, end] = [dates[0] ?? null, dates.at(-1) ?? null];
    }
    if (!start || !end) return null;
    if (drag?.id === i.id) {
      if (drag.mode !== "end") start = addDays(drag.start, drag.days);
      if (drag.mode !== "start") end = addDays(drag.end, drag.days);
      if (start > end) drag.mode === "start" ? (start = end) : (end = start);
    }
    return { start, end, left: diffDays(min, start) * px, width: Math.max((diffDays(start, end) + 1) * px, 8) };
  };
  const spans = rows.map((r) => span(r.issue, r.children));
  const total = (diffDays(min, max) + 1) * px;
  const months: { label: string; left: number }[] = [];
  for (let m = min; m <= max; m = `${addDays(m, 32).slice(0, 7)}-01`) months.push({ label: formatDay(m, { month: "short", year: "2-digit" }), left: diffDays(min, m) * px });
  const weeks = zoom === "semanas" ? Array.from({ length: Math.floor(diffDays(min, max) / 7) + 1 }, (_, i) => addDays(min, i * 7)) : [];

  const begin = (e: PointerEvent, i: IssueCard, mode: Drag["mode"], s: { start: string; end: string }) => {
    if (!editable || e.button) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = false;
    setDrag({ id: i.id, mode, x: e.clientX, days: 0, start: s.start, end: s.end });
  };
  const during = (e: PointerEvent) => {
    if (!drag) return;
    const days = Math.round((e.clientX - drag.x) / px);
    if (Math.abs(e.clientX - drag.x) > 3) moved.current = true;
    if (days !== drag.days) setDrag({ ...drag, days });
  };
  const finish = (i: IssueCard, s: { start: string; end: string }) => {
    if (drag?.days) move.mutate({ issue: i, patch: { startDate: s.start, dueDate: s.end } });
    setTimeout(() => setDrag(null), 0);
  };
  const index = new Map(rows.map((r, n) => [r.issue.id, n]));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">{filter.bar}
        <div role="group" aria-label="Escala" className="flex overflow-hidden rounded-md border sm:ml-auto">{(Object.keys(ZOOM) as (keyof typeof ZOOM)[]).map((z) => <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)} className={clsx("h-8 px-3 first-letter:uppercase", zoom === z ? "bg-ion text-on-ion" : "hover:bg-tint")}>{z[0].toUpperCase() + z.slice(1)}</button>)}</div>
      </div>
      {!rows.length ? <Empty title="Nada no cronograma" text="Crie uma epic ou defina início e vencimento em uma tarefa." /> : (
        <div ref={scroller} className="relative max-h-[72vh] overflow-auto rounded-lg border">
          <div style={{ width: `calc(var(--names) + ${total}px)` }} className="relative [--names:150px] sm:[--names:290px]">
            <div className="sticky top-0 z-20 flex h-11 border-b bg-ground"><div className="sticky left-0 z-10 flex w-(--names) shrink-0 items-center border-r bg-ground px-3 font-medium">Item</div><div className="relative flex-1">{months.map((m) => <span key={m.left} className="absolute top-1 border-l pl-1.5 text-[13px] font-medium whitespace-nowrap" style={{ left: m.left, height: 40 }}>{m.label}</span>)}{weeks.map((w) => <span key={w} className="absolute bottom-0.5 pl-1.5 text-[11px] text-soft" style={{ left: diffDays(min, w) * px }}>{w.slice(8)}</span>)}</div></div>
            {rows.map(({ issue, children, depth }, n) => {
              const s = spans[n];
              const doneShare = children.length ? children.filter((c) => category.get(c.statusId) === "DONE").length / children.length : category.get(issue.statusId) === "DONE" ? 1 : 0;
              const color = issue.type === "EPIC" ? "#A65A1F" : CATEGORY_COLOR[category.get(issue.statusId)!];
              return (
                <div key={issue.id} className="flex" style={{ height: ROW }}>
                  <div className="sticky left-0 z-10 flex w-(--names) shrink-0 items-center gap-1.5 border-r border-b bg-card px-2" style={{ paddingLeft: 8 + depth * 22 }}>
                    {issue.type === "EPIC" && <button type="button" aria-expanded={!closed.includes(issue.id)} aria-label={`${closed.includes(issue.id) ? "Expandir" : "Recolher"} ${issue.title}`} onClick={() => setClosed((c) => (c.includes(issue.id) ? c.filter((x) => x !== issue.id) : [...c, issue.id]))}>{closed.includes(issue.id) ? <ChevronRight size={15} /> : <ChevronDown size={15} />}</button>}
                    <TypeIcon type={issue.type} size={15} /><button type="button" className="truncate text-left hover:underline" title={issue.title} onClick={() => open(issue.key)}>{issue.title}</button>
                  </div>
                  <div className="relative flex-1 border-b">
                    {s ? (
                      <div role="button" tabIndex={0} data-bar={issue.key} title={`${issue.title}: ${formatDay(s.start)} a ${formatDay(s.end)}${children.length ? `, ${Math.round(doneShare * 100)}% concluída` : ""}`} aria-label={`${issue.key}, ${formatDay(s.start)} a ${formatDay(s.end)}`}
                        className={clsx("group absolute top-2 h-[22px] overflow-hidden rounded-sm border select-none", editable && "cursor-grab touch-none active:cursor-grabbing", !issue.startDate && !issue.dueDate && "border-dashed")} style={{ left: s.left, width: s.width, borderColor: color, background: `${color}26` }}
                        onPointerDown={(e) => begin(e, issue, "move", s)} onPointerMove={during} onPointerUp={() => finish(issue, s)} onClick={() => !moved.current && open(issue.key)} onKeyDown={(e) => {
                          if (e.key === "Enter") return open(issue.key);
                          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
                          if (step && editable) e.preventDefault(), move.mutate({ issue, patch: { startDate: addDays(s.start, step), dueDate: addDays(s.end, step) } });
                        }}>
                        <span className="pointer-events-none absolute inset-y-0 left-0" style={{ width: `${doneShare * 100}%`, background: color, opacity: 0.75 }} />
                        {drag?.id === issue.id && <span className="pointer-events-none relative px-1.5 text-[11px] whitespace-nowrap">{formatDay(s.start)} a {formatDay(s.end)}</span>}
                        {editable && (["start", "end"] as const).map((side) => <span key={side} data-handle={side} className={clsx("absolute inset-y-0 w-1.5 cursor-ew-resize opacity-0 group-hover:opacity-100", side === "start" ? "left-0" : "right-0")} style={{ background: color }} onPointerDown={(e) => begin(e, issue, side, s)} onPointerMove={during} onPointerUp={(e) => { e.stopPropagation(); finish(issue, s); }} />)}
                      </div>
                    ) : editable && <button type="button" className="absolute top-1.5 rounded-sm border border-dashed px-2 py-0.5 text-[13px] text-soft hover:bg-tint" style={{ left: diffDays(min, today) * px + 6 }} onClick={() => move.mutate({ issue, patch: { startDate: today, dueDate: addDays(today, 13) } })}>Definir datas</button>}
                  </div>
                </div>
              );
            })}
            <svg aria-hidden className="pointer-events-none absolute z-[5] top-11 left-(--names)" width={total} height={rows.length * ROW}>
              <line x1={(diffDays(min, today) + 0.5) * px} x2={(diffDays(min, today) + 0.5) * px} y1="0" y2="100%" stroke="#7A3B5E" strokeWidth="1.5" />
              {rows.flatMap(({ issue }, to) => issue.blockedByIds.map((id) => {
                const from = index.get(id);
                const [a, b] = [from === undefined ? null : spans[from], spans[to]];
                if (from === undefined || !a || !b) return null;
                const [x1, y1, x2, y2] = [a.left + a.width, from * ROW + 19, b.left, to * ROW + 19];
                const late = a.end >= b.start;
                return <g key={`${id}-${issue.id}`} stroke={late ? "#B23A2E" : "#5F566A"} fill="none" strokeWidth="1.5"><path d={x2 > x1 + 16 ? `M${x1} ${y1}H${x1 + 8}V${y2}H${x2 - 4}` : `M${x1} ${y1}h8V${(y1 + y2) / 2}H${x2 - 10}V${y2}h6`} /><path d={`M${x2 - 5} ${y2 - 4}l5 4l-5 4z`} fill={late ? "#B23A2E" : "#5F566A"} stroke="none" /></g>;
              }))}
            </svg>
          </div>
        </div>
      )}
      <p className="text-soft">Arraste a barra para mudar o período ou as pontas para mudar uma data. A linha vermelha marca uma dependência com datas sobrepostas.</p>
    </div>
  );
}
