import { citedNumbers, repoName } from "@/lib/github";
import { describe, expect, it } from "vitest";
import { addDays, dayRange, localDay } from "@/lib/dates";
import { csvCell } from "@/lib/export";
import { can, effectiveRole } from "@/lib/permissions";
import { parseQuery } from "@/lib/query-language";
import { matches } from "@/server/services/automations";
import { sniff } from "@/server/services/files";
import { cleanHtml } from "@/server/services/issues";
import { between } from "@/server/services/rank";
import { burn, cumulativeFlow } from "@/server/services/reports";

describe("consultas", () => {
  it("lê o exemplo da especificação", () => {
    expect(parseQuery('project = "DEV" AND status = "In Progress"').where).toEqual({ kind: "and", items: [
      { kind: "clause", field: "project", op: "=", values: ["DEV"] }, { kind: "clause", field: "status", op: "=", values: ["In Progress"] }] });
  });
  it("dá precedência ao AND e respeita parênteses", () => {
    expect(parseQuery("type = Bug OR type = Task AND points > 3").where?.kind).toBe("or");
    expect(parseQuery("(type = Bug OR type = Task) AND points > 3").where?.kind).toBe("and");
  });
  it("lê IN, NOT IN, IS EMPTY e ORDER BY", () => {
    const q = parseQuery('status NOT IN ("To Do", Done) AND assignee IS NOT EMPTY ORDER BY due DESC, key');
    expect(q.orderBy).toEqual([{ field: "due", dir: "desc" }, { field: "key", dir: "asc" }]);
    expect(q.where).toMatchObject({ items: [{ op: "NOT IN", values: ["To Do", "Done"] }, { op: "NOT EMPTY" }] });
  });
  it.each(["project =", "cor = azul", "status = Done AND", "(status = Done", "status Done", 'title = "aberto'])("explica o erro em: %s", (q) => expect(() => parseQuery(q)).toThrow());
});

describe("permissões", () => {
  it("restringe por perfil", () => {
    expect(can("VIEWER", "issue.edit")).toBe(false);
    expect(can("MEMBER", "issue.edit")).toBe(true);
    expect(can("MEMBER", "sprint.manage")).toBe(false);
    expect(can("MANAGER", "project.delete")).toBe(false);
  });
  it("combina espaço e projeto", () => {
    expect(effectiveRole("ADMIN", null)).toBe("ADMIN");
    expect(effectiveRole("MEMBER", null)).toBeNull();
    expect(effectiveRole("VIEWER", "MANAGER")).toBe("VIEWER");
  });
});

describe("posição", () => {
  it("fica entre os vizinhos e avisa quando falta espaço", () => {
    expect(between(1, 2)).toBe(1.5);
    expect(between(null, 10)).toBeLessThan(10);
    expect(between(1, 1)).toBeNull();
  });
});

describe("relatórios", () => {
  it("calcula burndown com mudança de escopo", () => {
    const r = burn([{ points: 5, addedAt: "2026-01-01", removedAt: null, resolvedAt: "2026-01-02" }, { points: 3, addedAt: "2026-01-02", removedAt: null, resolvedAt: null }, { points: 2, addedAt: "2026-01-01", removedAt: "2026-01-03", resolvedAt: null }], "2026-01-01", "2026-01-04", "2026-01-03");
    expect(r.map((d) => d.remaining)).toEqual([7, 5, 3, null]);
    expect(r.map((d) => d.scope)).toEqual([7, 10, 8, null]);
    expect(r[0].ideal).toBe(7);
    expect(r[3].ideal).toBe(0);
  });
  it("reconstrói o fluxo a partir do histórico", () => {
    expect(cumulativeFlow([{ id: "a", createdDay: "2026-01-01", category: "DONE" }, { id: "b", createdDay: "2026-01-02", category: "TODO" }], [{ issueId: "a", day: "2026-01-03", from: "DOING" }, { issueId: "a", day: "2026-01-02", from: "TODO" }], dayRange("2026-01-01", "2026-01-03"))).toEqual([
      { day: "2026-01-01", TODO: 1, DOING: 0, DONE: 0 }, { day: "2026-01-02", TODO: 1, DOING: 1, DONE: 0 }, { day: "2026-01-03", TODO: 1, DOING: 0, DONE: 1 }]);
  });
});

describe("segurança e utilidades", () => {
  it("remove código da descrição", () => {
    const html = cleanHtml('<p onclick="x()">oi</p><script>alert(1)</script><a href="javascript:alert(1)">a</a><img src=x onerror=alert(1)>');
    expect(html).not.toMatch(/script|onclick|onerror|img/);
    expect(html).toContain("<p>oi</p>");
  });
  it("reconhece arquivos pelo conteúdo", () => {
    expect(sniff(Buffer.from("89504e470d0a1a0a", "hex"), "a.txt")).toBe("image/png");
    expect(sniff(Buffer.from("<script>"), "a.html")).toBeNull();
    expect(sniff(Buffer.from("<svg/>"), "a.png")).toBeNull();
  });
  it("neutraliza fórmulas no CSV", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell('a;"b"')).toBe('"a;""b"""');
    expect(csvCell(-3)).toBe("-3");
  });
  it("soma dias e usa o dia de Brasília", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(localDay("2026-01-02T01:00:00Z")).toBe("2026-01-01");
  });
  it("avalia condições de automação", () => {
    const issue = { priority: "HIGHEST", type: "BUG", statusId: "s", assigneeId: null };
    expect(matches([{ field: "priority", op: "eq", value: "HIGHEST" }, { field: "assignee", op: "eq", value: "" }], issue)).toBe(true);
    expect(matches([{ field: "type", op: "neq", value: "BUG" }], issue)).toBe(false);
  });
});

describe("citações de tarefas em commits", () => {
  it("acha as tarefas do projeto, sem repetir e sem confundir com outras chaves", () => {
    expect(citedNumbers("DEV-12: ajusta login (dev-3, DEV-12)", "DEV")).toEqual([12, 3]);
    expect(citedNumbers("feat/DEV-7-tela", "DEV")).toEqual([7]);
    expect(citedNumbers("XDEV-1 A-DEV-2 DEV-3a DEV- DEVX-4 OPS-5", "DEV")).toEqual([]);
  });
  it("aceita o nome ou o endereço do repositório", () => {
    expect(["Lopex57/FinancesApp", "https://github.com/Lopex57/FinancesApp", "https://github.com/Lopex57/FinancesApp.git"].map(repoName)).toEqual(Array(3).fill("Lopex57/FinancesApp"));
    expect(["FinancesApp", "https://gitlab.com/a/b", "a/b/c", ""].map(repoName)).toEqual([null, null, null, null]);
  });
});
