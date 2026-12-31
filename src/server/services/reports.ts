import { addDays, dayRange, diffDays, localDay, toDay } from "@/lib/dates";
import type { CategoryName } from "@/lib/labels";
import type { Actor } from "../auth";
import { projectAccess } from "../access";
import { db } from "../db";
import { statusShapes } from "./issues";

export type SprintEntry = { points: number; addedAt: string; removedAt: string | null; resolvedAt: string | null };

/** Um ponto por dia. Entradas depois do início aparecem como mudança de escopo. Dias futuros ficam nulos. */
export function burn(entries: SprintEntry[], start: string, end: string, today: string) {
  const days = dayRange(start, end);
  const total = entries.filter((e) => e.addedAt <= start && !(e.removedAt && e.removedAt <= start)).reduce((t, e) => t + e.points, 0);
  return days.map((day, i) => {
    const inScope = entries.filter((e) => (e.addedAt <= day || day === start && e.addedAt <= start) && !(e.removedAt && e.removedAt <= day));
    const scope = inScope.reduce((t, e) => t + e.points, 0);
    const done = inScope.filter((e) => e.resolvedAt && e.resolvedAt <= day).reduce((t, e) => t + e.points, 0);
    const ideal = days.length > 1 ? Number((total * (1 - i / (days.length - 1))).toFixed(1)) : 0;
    return { day, ideal, scope: day > today ? null : scope, done: day > today ? null : done, remaining: day > today ? null : scope - done };
  });
}

type FlowIssue = { id: string; createdDay: string; category: CategoryName };
type FlowChange = { issueId: string; day: string; from: CategoryName };
/** Reconstrói a categoria de cada tarefa ao fim de cada dia, voltando do estado atual pelo histórico. */
export function cumulativeFlow(issues: FlowIssue[], changesNewestFirst: FlowChange[], days: string[]) {
  const state = new Map(issues.map((i) => [i.id, i.category]));
  let c = 0;
  const out: { day: string; TODO: number; DOING: number; DONE: number }[] = [];
  for (const day of [...days].reverse()) {
    for (; c < changesNewestFirst.length && changesNewestFirst[c].day > day; c++) state.set(changesNewestFirst[c].issueId, changesNewestFirst[c].from);
    const row = { day, TODO: 0, DOING: 0, DONE: 0 };
    for (const i of issues) if (i.createdDay <= day) row[state.get(i.id)!]++;
    out.push(row);
  }
  return out.reverse();
}

export async function sprintReport(sprintId: string) {
  const sprint = await db.sprint.findUniqueOrThrow({
    where: { id: sprintId },
    include: { history: { include: { issue: { include: { status: true, project: { select: { key: true } } } } } } },
  });
  const start = localDay(sprint.startedAt ?? sprint.createdAt);
  const planned = toDay(sprint.endDate) ?? localDay();
  const end = sprint.completedAt ? localDay(sprint.completedAt) : planned < start ? start : planned;
  const live = sprint.history.filter((h) => !h.issue.deletedAt);
  const entries = live.map((h) => ({
    points: h.issue.storyPoints ?? 0,
    addedAt: localDay(h.addedAt),
    // A saída gravada no momento da conclusão não conta como redução de escopo.
    removedAt: h.removedAt && !(sprint.completedAt && h.removedAt >= new Date(sprint.completedAt.getTime() - 60_000)) ? localDay(h.removedAt) : null,
    resolvedAt: h.issue.resolvedAt && localDay(h.issue.resolvedAt),
  }));
  const item = (h: (typeof live)[number]) => ({ key: `${h.issue.project.key}-${h.issue.number}`, title: h.issue.title, type: h.issue.type, points: h.issue.storyPoints, status: h.issue.status.name, category: h.issue.status.category });
  const until = sprint.completedAt ?? new Date();
  const isDone = (h: (typeof live)[number]) => !!h.issue.resolvedAt && h.issue.resolvedAt <= until;
  const stayed = live.filter((h, i) => !entries[i].removedAt);
  return {
    sprint: { id: sprint.id, name: sprint.name, goal: sprint.goal, state: sprint.state, startDate: toDay(sprint.startDate), endDate: toDay(sprint.endDate), committed: sprint.committedPoints, completed: sprint.completedPoints },
    burn: burn(entries, start, end, localDay()),
    done: stayed.filter(isDone).map(item),
    open: stayed.filter((h) => !isDone(h)).map(item),
    removed: live.filter((_, i) => entries[i].removedAt).map(item),
  };
}

export async function projectReport(actor: Actor, ref: string, from: string, to: string) {
  const { project } = await projectAccess(actor, ref, "view");
  const [issues, statuses, logs, sprints] = await Promise.all([
    db.issue.findMany({ where: { projectId: project.id, deletedAt: null }, include: { status: true, assignee: { select: { name: true } } } }),
    db.issueStatus.findMany({ where: { projectId: project.id }, orderBy: { position: "asc" } }),
    db.activityLog.findMany({ where: { projectId: project.id, field: "status", issue: { deletedAt: null } }, orderBy: { createdAt: "desc" } }),
    db.sprint.findMany({ where: { projectId: project.id, state: { not: "PLANNED" } }, orderBy: { startedAt: "asc" } }),
  ]);
  const category = new Map(statuses.map((s) => [s.id, s.category]));
  const days = dayRange(from, to);
  const count = <T,>(items: T[], name: (t: T) => string) => {
    const m = new Map<string, number>();
    for (const i of items) m.set(name(i), (m.get(name(i)) ?? 0) + 1);
    return m;
  };
  const inRange = issues.filter((i) => localDay(i.createdAt) <= to && localDay(i.createdAt) >= from);
  const created = count(issues, (i) => localDay(i.createdAt));
  const resolved = count(issues.filter((i) => i.resolvedAt), (i) => localDay(i.resolvedAt!));
  const finished = issues.filter((i) => i.resolvedAt && localDay(i.resolvedAt) >= from && localDay(i.resolvedAt) <= to);
  const leadTimes = finished.map((i) => ({ type: i.type, days: (i.resolvedAt!.getTime() - i.createdAt.getTime()) / 86_400_000 }));
  const average = (xs: number[]) => (xs.length ? Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)) : null);
  const byStatus = count(inRange, (i) => i.statusId);
  const byPriority = count(inRange, (i) => i.priority);
  return {
    totals: { created: inRange.length, resolved: finished.length, averageDays: average(leadTimes.map((l) => l.days)) },
    createdVsResolved: days.map((day) => ({ day, created: created.get(day) ?? 0, resolved: resolved.get(day) ?? 0 })),
    cumulativeFlow: cumulativeFlow(
      issues.map((i) => ({ id: i.id, createdDay: localDay(i.createdAt), category: i.status.category })),
      logs.filter((l) => l.issueId).map((l) => ({ issueId: l.issueId!, day: localDay(l.createdAt), from: category.get(l.fromId!) ?? "TODO" })),
      days,
    ),
    byStatus: statuses.map((s) => ({ name: s.name, category: s.category, value: byStatus.get(s.id) ?? 0 })),
    byPriority: ["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"].map((p) => ({ name: p, value: byPriority.get(p) ?? 0 })),
    byAssignee: [...count(inRange, (i) => i.assignee?.name ?? "Sem responsável")].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    leadTimeByType: [...new Set(leadTimes.map((l) => l.type))].map((type) => ({ name: type, value: average(leadTimes.filter((l) => l.type === type).map((l) => l.days)) })),
    velocity: sprints.filter((s) => s.state === "COMPLETED").slice(-8).map((s) => ({ id: s.id, name: s.name, committed: s.committedPoints ?? 0, completed: s.completedPoints ?? 0 })),
    sprints: sprints.map((s) => ({ id: s.id, name: s.name, state: s.state })).reverse(),
  };
}

export async function dashboard(actor: Actor, projectId: string | null, period: number) {
  const { visibleProjects } = await import("../access");
  const project = { ...visibleProjects(actor), archivedAt: null, ...(projectId ? { id: projectId } : {}) };
  const where = { deletedAt: null, project };
  const today = localDay();
  const from = addDays(today, -(period - 1));
  const previous = addDays(from, -period);
  const [projects, issues, sprints, activity] = await Promise.all([
    db.project.count({ where: project }),
    db.issue.findMany({ where, include: { status: true, project: { select: { key: true } } } }),
    db.sprint.findMany({ where: { state: "ACTIVE", project }, include: { project: { select: { key: true, name: true } }, issues: { where: { deletedAt: null }, orderBy: { rank: "asc" }, include: { status: true } } } }),
    db.activityLog.findMany({ where: { project, OR: [{ issueId: null }, { issue: { deletedAt: null } }] }, orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { name: true, avatarColor: true } }, issue: { select: { number: true, title: true } }, project: { select: { key: true } } } }),
  ]);
  const shapes = await statusShapes([...issues, ...sprints].map((x) => x.projectId));
  const open = issues.filter((i) => i.status.category !== "DONE");
  const card = (i: (typeof issues)[number]) => ({ key: `${i.project.key}-${i.number}`, title: i.title, type: i.type, priority: i.priority, status: i.status.name, category: i.status.category, shape: shapes.get(i.statusId), dueDate: toDay(i.dueDate) });
  const doneDays = issues.filter((i) => i.resolvedAt).map((i) => localDay(i.resolvedAt!));
  const inPeriod = doneDays.filter((d) => d >= from).length;
  return {
    today,
    totals: {
      projects, issues: issues.length, done: issues.length - open.length, open: open.length,
      overdue: open.filter((i) => i.dueDate && toDay(i.dueDate)! < today).length,
      sprints: sprints.length, throughput: inPeriod, previousThroughput: doneDays.filter((d) => d >= previous && d < from).length,
    },
    mine: open.filter((i) => i.assigneeId === actor.userId).sort((a, b) => (toDay(a.dueDate) ?? "9") < (toDay(b.dueDate) ?? "9") ? -1 : 1).slice(0, 10).map(card),
    upcoming: open.filter((i) => i.dueDate && toDay(i.dueDate)! >= today && diffDays(today, toDay(i.dueDate)!) <= 14).sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime()).slice(0, 10).map(card),
    byCategory: (["TODO", "DOING", "DONE"] as const).map((name) => ({ name, value: issues.filter((i) => i.status.category === name).length })),
    byPriority: ["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"].map((name) => ({ name, value: open.filter((i) => i.priority === name).length })),
    productivity: dayRange(from, today).map((day) => ({ day, done: doneDays.filter((d) => d === day).length })),
    sprints: sprints.map((s) => ({ id: s.id, name: s.name, project: s.project, endDate: toDay(s.endDate), threads: s.issues.filter((i) => i.type !== "SUBTASK").map((i) => shapes.get(i.statusId) ?? i.status.category) })),
    activity: activity.map((a) => ({ id: a.id, action: a.action, field: a.field, fromValue: a.fromValue, toValue: a.toValue, createdAt: a.createdAt.toISOString(), actor: a.actor, issue: a.issue && { key: `${a.project.key}-${a.issue.number}`, title: a.issue.title }, projectKey: a.project.key })),
  };
}
export type Dashboard = Awaited<ReturnType<typeof dashboard>>;
export type ProjectReport = Awaited<ReturnType<typeof projectReport>>;
export type SprintReport = Awaited<ReturnType<typeof sprintReport>>;
