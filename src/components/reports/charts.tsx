"use client";
import type { ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDay } from "@/lib/dates";

const axis = { tick: { fontSize: 13, fill: "var(--soft)" }, tickLine: false, axisLine: { stroke: "var(--line)" } };
const grid = <CartesianGrid vertical={false} stroke="var(--line)" />;
const tooltip = { contentStyle: { borderRadius: 16, borderColor: "var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 14 }, labelFormatter: (l: ReactNode) => (/^\d{4}-/.test(String(l)) ? formatDay(String(l), { day: "2-digit", month: "long" }) : l), isAnimationActive: false };
const legend = <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 13, paddingTop: 6 }} formatter={(name) => <span style={{ color: "var(--ink)" }}>{name}</span>} />;

export function Figure({ title, note, empty, height = 250, children, className }: { title: string; note: string; empty?: boolean; height?: number; children: ReactNode; className?: string }) {
  return (
    <figure className={`panel min-w-0 p-5 ${className ?? ""}`} data-chart={empty ? undefined : title} data-note={note}>
      <figcaption className="mb-3"><h2>{title}</h2><p className="text-soft">{note}</p></figcaption>
      {empty ? <p className="grid place-items-center text-soft" style={{ height }}>Ainda não há dados neste recorte.</p> : <ResponsiveContainer width="100%" height={height}>{children as never}</ResponsiveContainer>}
    </figure>
  );
}
type Series = { key: string; name: string; color: string; dashed?: boolean };

export const Lines = ({ data, series, step, ...size }: { data: object[]; series: Series[]; step?: boolean; width?: number; height?: number }) => (
  <LineChart data={data} margin={{ left: -18, right: 12, top: 6 }} {...size}>{grid}<XAxis dataKey="day" tickFormatter={(d) => formatDay(d)} minTickGap={28} {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tooltip} />{legend}
    {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? "0.1 7" : undefined} dot={false} type={step && !s.dashed ? "stepAfter" : "linear"} isAnimationActive={false} />)}
  </LineChart>
);
export const Areas = ({ data, series, ...size }: { data: object[]; series: Series[]; width?: number; height?: number }) => (
  <AreaChart data={data} margin={{ left: -18, right: 12, top: 6 }} {...size}>{grid}<XAxis dataKey="day" tickFormatter={(d) => formatDay(d)} minTickGap={28} {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tooltip} />{legend}
    {series.map((s) => <Area key={s.key} dataKey={s.key} name={s.name} stackId="a" stroke={s.color} fill={s.color} fillOpacity={0.9} type="linear" isAnimationActive={false} />)}
  </AreaChart>
);
export const Columns = ({ data, series, x, ...size }: { data: object[]; series: Series[]; x: string; width?: number; height?: number }) => (
  <BarChart data={data} margin={{ left: -18, right: 12, top: 6 }} barGap={2} {...size}>{grid}<XAxis dataKey={x} tickFormatter={(d) => (/^\d{4}-/.test(d) ? formatDay(d) : d)} minTickGap={10} {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip cursor={{ fill: "var(--tint)" }} {...tooltip} />{series.length > 1 && legend}
    {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={36} radius={6} isAnimationActive={false} />)}
  </BarChart>
);
/** Barras horizontais com o valor ao lado: boas para comparar categorias com nome. */
export const Ranking = ({ data, unit = "Tarefas", ...size }: { data: { name: string; value: number | null; color: string }[]; unit?: string; width?: number; height?: number }) => (
  <BarChart data={data} layout="vertical" margin={{ left: 6, right: 34 }} {...size}><XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" width={112} {...axis} axisLine={false} tick={{ fontSize: 13, fill: "var(--ink)" }} /><Tooltip cursor={{ fill: "var(--tint)" }} {...tooltip} />
    <Bar dataKey="value" name={unit} maxBarSize={22} radius={11} isAnimationActive={false}>{data.map((d) => <Cell key={d.name} fill={d.color} />)}<LabelList dataKey="value" position="right" fontSize={13} fill="var(--ink)" /></Bar>
  </BarChart>
);
