import { addDays, fromDay, localDay } from "@/lib/dates";
import { ISSUE_TYPES, PRIORITIES } from "@/lib/labels";
import { parseQuery, QueryError, type Node, type QueryField } from "@/lib/query-language";
import type { Actor } from "../auth";
import { visibleProjects } from "../access";
import { db, type Prisma } from "../db";
import { badRequest } from "../errors";
import { cardInclude, statusShapes, toCard } from "./issues";

type Where = Prisma.IssueWhereInput;
type Clause = Extract<Node, { kind: "clause" }>;
const same = (value: string) => ({ equals: value, mode: "insensitive" as const });

function parseDay(value: string) {
  const relative = /^([+-]?\d+)([dwm])$/.exec(value);
  if (relative) return addDays(localDay(), Number(relative[1]) * { d: 1, w: 7, m: 30 }[relative[2] as "d"]);
  if (value.toLowerCase() === "today()" || value.toLowerCase() === "now()") return localDay();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(fromDay(value).getTime())) throw new QueryError(`Data inválida: "${value}". Use AAAA-MM-DD, today() ou um prazo relativo como -7d.`);
  return value;
}

/** Igualdade para um único valor. */
function equals(actor: Actor, field: QueryField, value: string): Where {
  const person = value.toLowerCase() === "currentuser()" ? { id: actor.userId } : { OR: [{ name: same(value) }, { email: same(value) }] };
  switch (field) {
    case "project": return { project: { OR: [{ key: same(value) }, { name: same(value) }] } };
    case "status": return { status: { name: same(value) } };
    case "assignee": return { assignee: { is: person } };
    case "reporter": return { reporter: { is: person } };
    case "sprint": return { sprint: { is: value.toLowerCase() === "opensprints()" ? { state: "ACTIVE" } : { name: same(value) } } };
    case "version": return { version: { is: { name: same(value) } } };
    case "label": return { labels: { some: { label: { name: same(value) } } } };
    case "component": return { components: { some: { component: { name: same(value) } } } };
    case "title": case "description": return { [field]: same(value) };
    case "text": return contains(field, value);
    case "epic": return { epic: { is: { OR: [{ title: same(value) }, ...(keyWhere(value) ? [keyWhere(value)!] : [])] } } };
    case "key": {
      const where = keyWhere(value);
      if (!where) throw new QueryError(`Identificador inválido: "${value}". Exemplo: DEV-12.`);
      return where;
    }
    case "priority": case "type": {
      const options: readonly string[] = field === "priority" ? PRIORITIES : ISSUE_TYPES;
      if (!options.includes(value.toUpperCase())) throw new QueryError(`Valor inválido para ${field}: "${value}".`);
      return { [field]: value.toUpperCase() };
    }
    case "points": {
      const n = Number(value);
      if (Number.isNaN(n)) throw new QueryError(`"${value}" não é um número.`);
      return { storyPoints: n };
    }
    default: return dateRange(field, "=", value);
  }
}

export function keyWhere(value: string): Where | null {
  const m = /^([a-z][a-z0-9]*)-(\d{1,9})$/i.exec(value.trim());
  return m && { number: Number(m[2]), project: { key: m[1].toUpperCase() } };
}

const contains = (field: QueryField, value: string): Where => {
  const like = { contains: value, mode: "insensitive" as const };
  if (field === "title" || field === "description") return { [field]: like };
  if (field === "text") return { OR: [{ title: like }, { description: like }, { comments: { some: { body: like } } }] };
  throw new QueryError(`O operador ~ só funciona com text, title e description.`);
};

const DATE_COLUMN = { created: "createdAt", updated: "updatedAt", resolved: "resolvedAt", due: "dueDate" } as const;
function dateRange(field: QueryField, op: string, value: string): Where {
  const column = DATE_COLUMN[field as "due"];
  const day = parseDay(value);
  // "due" é um dia; os demais são instantes, comparados pelos limites do dia em Brasília (UTC-3).
  const at = (d: string) => (field === "due" ? fromDay(d) : new Date(`${d}T03:00:00Z`));
  const [start, end] = [at(day), at(addDays(day, 1))];
  const range = { "=": { gte: start, lt: end }, ">": { gte: end }, ">=": { gte: start }, "<": { lt: start }, "<=": { lt: end } }[op];
  return { [column]: range };
}

function clauseWhere(actor: Actor, { field, op, values }: Clause): Where {
  if (op === "EMPTY" || op === "NOT EMPTY") {
    const column = { assignee: "assigneeId", reporter: "reporterId", sprint: "sprintId", epic: "epicId", version: "versionId", points: "storyPoints", due: "dueDate", resolved: "resolvedAt" }[field as string];
    const where: Where | null = column ? { [column]: null } : field === "label" ? { labels: { none: {} } } : field === "component" ? { components: { none: {} } } : field === "description" ? { description: "" } : null;
    if (!where) throw new QueryError(`O campo ${field} nunca fica vazio.`);
    return op === "EMPTY" ? where : { NOT: where };
  }
  if (op === "IN" || op === "NOT IN") {
    const any = { OR: values.map((v) => equals(actor, field, v)) };
    return op === "IN" ? any : { NOT: any };
  }
  const [value] = values;
  if (op === "=") return equals(actor, field, value);
  if (op === "!=") return { NOT: equals(actor, field, value) };
  if (op === "~") return contains(field, value);
  if (op === "!~") return { NOT: contains(field, value) };
  if (field in DATE_COLUMN) return dateRange(field, op, value);
  if (field === "points") {
    equals(actor, field, value);
    return { storyPoints: { [{ ">": "gt", ">=": "gte", "<": "lt", "<=": "lte" }[op]]: Number(value) } };
  }
  if (field === "priority") {
    equals(actor, field, value);
    const at = PRIORITIES.indexOf(value.toUpperCase() as "HIGH");
    // PRIORITIES vai da mais alta para a mais baixa.
    return { priority: { in: PRIORITIES.filter((_, i) => ({ ">": i < at, ">=": i <= at, "<": i > at, "<=": i >= at })[op]) } };
  }
  throw new QueryError(`O operador ${op} não se aplica ao campo ${field}.`);
}

function nodeWhere(actor: Actor, node: Node): Where {
  if (node.kind === "clause") return clauseWhere(actor, node);
  if (node.kind === "and") return { AND: node.items.map((n) => nodeWhere(actor, n)) };
  if (node.kind === "or") return { OR: node.items.map((n) => nodeWhere(actor, n)) };
  return { NOT: nodeWhere(actor, (node as Extract<Node, { kind: "not" }>).item) };
}

function orderColumn(field: QueryField, dir: "asc" | "desc"): Prisma.IssueOrderByWithRelationInput {
  const nullsLast = { sort: dir, nulls: "last" as const };
  switch (field) {
    case "created": case "updated": return { [DATE_COLUMN[field]]: dir };
    case "due": return { dueDate: nullsLast };
    case "resolved": return { resolvedAt: nullsLast };
    case "points": return { storyPoints: nullsLast };
    // O enum começa em HIGHEST; "DESC" deve trazer a mais alta primeiro.
    case "priority": return { priority: dir === "desc" ? "asc" : "desc" };
    case "title": case "type": return { [field]: dir };
    case "key": return { number: dir };
    case "status": return { status: { position: dir } };
    case "project": return { project: { key: dir } };
    case "assignee": return { assignee: { name: dir } };
    default: throw new QueryError(`Não é possível ordenar por ${field}.`);
  }
}

export async function searchIssues(actor: Actor, query: string, page: number) {
  try {
    const parsed = parseQuery(query);
    const where: Where = { AND: [{ deletedAt: null, project: visibleProjects(actor) }, parsed.where ? nodeWhere(actor, parsed.where) : {}] };
    const orderBy = parsed.orderBy.length ? parsed.orderBy.map((o) => orderColumn(o.field, o.dir)) : [{ updatedAt: "desc" as const }];
    const size = 50;
    const [total, rows] = await Promise.all([
      db.issue.count({ where }),
      db.issue.findMany({ where, orderBy, take: size, skip: page * size, include: { ...cardInclude, status: true, assignee: true, sprint: true } }),
    ]);
    const shapes = await statusShapes(rows.map((r) => r.projectId));
    return {
      total,
      pages: Math.ceil(total / size),
      issues: rows.map((r) => ({ ...toCard(r), status: { name: r.status.name, category: r.status.category, shape: shapes.get(r.statusId) }, assignee: r.assignee && { name: r.assignee.name, avatarColor: r.assignee.avatarColor }, sprintName: r.sprint?.name ?? null })),
    };
  } catch (error) {
    if (error instanceof QueryError) throw badRequest(error.message);
    throw error;
  }
}

export async function quickSearch(actor: Actor, text: string) {
  const like = { contains: text, mode: "insensitive" as const };
  const byKey = keyWhere(text);
  const [issues, projects] = await Promise.all([
    db.issue.findMany({
      where: { AND: [{ deletedAt: null, project: visibleProjects(actor) }, { OR: [{ title: like }, { description: like }, ...(byKey ? [byKey] : [])] }] },
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { project: true, status: true },
    }),
    db.project.findMany({ where: { AND: [visibleProjects(actor), { OR: [{ name: like }, { key: like }] }] }, take: 4 }),
  ]);
  return {
    issues: issues.map((i) => ({ key: `${i.project.key}-${i.number}`, projectKey: i.project.key, title: i.title, type: i.type, status: i.status.name })),
    projects: projects.map((p) => ({ key: p.key, name: p.name, icon: p.icon, color: p.color })),
  };
}
