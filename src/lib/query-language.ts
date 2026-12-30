/**
 * Linguagem de consulta:  project = "DEV" AND status IN ("To Do", "Done") ORDER BY due ASC
 * Este arquivo só transforma texto em árvore; a tradução para o banco fica em server/services/search.ts.
 */
export const QUERY_FIELDS = ["project", "status", "priority", "assignee", "reporter", "sprint", "type", "epic", "label", "component", "version", "key", "text", "title", "description", "points", "created", "updated", "due", "resolved"] as const;
export type QueryField = (typeof QUERY_FIELDS)[number];
export type Operator = "=" | "!=" | "~" | "!~" | ">" | "<" | ">=" | "<=" | "IN" | "NOT IN" | "EMPTY" | "NOT EMPTY";
export type Node =
  | { kind: "and"; items: Node[] }
  | { kind: "or"; items: Node[] }
  | { kind: "not"; item: Node }
  | { kind: "clause"; field: QueryField; op: Operator; values: string[] };
export type ParsedQuery = { where: Node | null; orderBy: { field: QueryField; dir: "asc" | "desc" }[] };

export class QueryError extends Error {}

type Token = { type: "word" | "string" | "op" | "punct"; value: string; at: number };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  const re = /\s+|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(!=|!~|>=|<=|=|~|>|<)|([(),])|([\p{L}\p{N}_.\-@]+(?:\(\))?)/uy;
  let pos = 0;
  while (pos < input.length) {
    re.lastIndex = pos;
    const m = re.exec(input);
    if (!m) throw new QueryError(`Caractere inesperado "${input[pos]}" na posição ${pos + 1}.`);
    const quoted = m[1] ?? m[2];
    if (quoted !== undefined) tokens.push({ type: "string", value: quoted.replace(/\\(.)/g, "$1"), at: pos });
    else if (m[3]) tokens.push({ type: "op", value: m[3], at: pos });
    else if (m[4]) tokens.push({ type: "punct", value: m[4], at: pos });
    else if (m[5]) tokens.push({ type: "word", value: m[5], at: pos });
    pos = re.lastIndex;
  }
  return tokens;
}

export function parseQuery(input: string): ParsedQuery {
  const tokens = tokenize(input);
  let i = 0;
  let depth = 0;
  const isWord = (w: string, offset = 0) => tokens[i + offset]?.type === "word" && tokens[i + offset].value.toUpperCase() === w;
  const fail = (expected: string): never => {
    const t = tokens[i];
    throw new QueryError(t ? `Esperava ${expected}, mas encontrei "${t.value}" na posição ${t.at + 1}.` : `A consulta terminou antes da hora: faltou ${expected}.`);
  };
  const field = (): QueryField => {
    const t = tokens[i];
    const name = t?.value.toLowerCase();
    if (t?.type !== "word") return fail("um campo");
    if (!(QUERY_FIELDS as readonly string[]).includes(name)) throw new QueryError(`Campo desconhecido: "${t.value}". Use: ${QUERY_FIELDS.join(", ")}.`);
    i++;
    return name as QueryField;
  };
  const value = () => {
    const t = tokens[i];
    if (t?.type !== "word" && t?.type !== "string") return fail("um valor");
    i++;
    return t.value;
  };

  function or(): Node {
    const items = [and()];
    while (isWord("OR")) i++, items.push(and());
    return items.length > 1 ? { kind: "or", items } : items[0];
  }
  function and(): Node {
    const items = [unary()];
    while (isWord("AND")) i++, items.push(unary());
    return items.length > 1 ? { kind: "and", items } : items[0];
  }
  function unary(): Node {
    if (++depth > 200) throw new QueryError("A consulta tem partes demais.");
    if (isWord("NOT")) return i++, { kind: "not", item: unary() };
    if (tokens[i]?.value === "(" && tokens[i].type === "punct") {
      i++;
      const node = or();
      if (tokens[i]?.value !== ")") fail('")"');
      i++;
      return node;
    }
    return clause();
  }
  function clause(): Node {
    const f = field();
    if (isWord("IS")) {
      i++;
      const negative = isWord("NOT") && !!++i;
      if (!isWord("EMPTY") && !isWord("NULL")) fail("EMPTY");
      i++;
      return { kind: "clause", field: f, op: negative ? "NOT EMPTY" : "EMPTY", values: [] };
    }
    const negative = isWord("NOT") && isWord("IN", 1) && !!++i;
    if (isWord("IN")) {
      i++;
      if (tokens[i]?.value !== "(") fail('"("');
      i++;
      const values = [value()];
      while (tokens[i]?.value === ",") i++, values.push(value());
      if (tokens[i]?.value !== ")") fail('")"');
      i++;
      return { kind: "clause", field: f, op: negative ? "NOT IN" : "IN", values };
    }
    if (tokens[i]?.type !== "op") fail("um operador (=, !=, ~, >, <, IN, IS)");
    const op = tokens[i++].value as Operator;
    return { kind: "clause", field: f, op, values: [value()] };
  }

  const where = tokens.length && !isWord("ORDER") ? or() : null;
  const orderBy: ParsedQuery["orderBy"] = [];
  if (isWord("ORDER")) {
    i++;
    if (!isWord("BY")) fail("BY");
    do {
      i++;
      const f = field();
      const dir = isWord("DESC") ? (i++, "desc" as const) : (isWord("ASC") && i++, "asc" as const);
      orderBy.push({ field: f, dir });
    } while (tokens[i]?.value === ",");
  }
  if (i < tokens.length) fail("AND, OR ou ORDER BY");
  return { where, orderBy };
}
