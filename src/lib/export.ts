import type { ProjectReport, SprintReport } from "./types";

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Neutraliza fórmulas: um título iniciado por "=" não deve ser executado ao abrir a planilha. */
export const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function reportTables(r: ProjectReport, s?: SprintReport): [string, string[], unknown[][]][] {
  return [
    ["Resumo do período", ["Criadas", "Resolvidas", "Tempo médio (dias)"], [[r.totals.created, r.totals.resolved, r.totals.averageDays]]],
    ["Tarefas por status", ["Status", "Tarefas"], r.byStatus.map((x) => [x.name, x.value])],
    ["Por prioridade", ["Prioridade", "Tarefas"], r.byPriority.map((x) => [x.name, x.value])],
    ["Por responsável", ["Responsável", "Tarefas"], r.byAssignee.map((x) => [x.name, x.value])],
    ["Tempo médio por tipo", ["Tipo", "Dias"], r.leadTimeByType.map((x) => [x.name, x.value])],
    ["Velocidade", ["Sprint", "Planejado", "Concluído"], r.velocity.map((x) => [x.name, x.committed, x.completed])],
    ["Criadas e resolvidas", ["Dia", "Criadas", "Resolvidas"], r.createdVsResolved.map((x) => [x.day, x.created, x.resolved])],
    ["Fluxo cumulativo", ["Dia", "A fazer", "Em andamento", "Concluído"], r.cumulativeFlow.map((x) => [x.day, x.TODO, x.DOING, x.DONE])],
    ...(s ? [
      [`Burndown e burnup: ${s.sprint.name}`, ["Dia", "Ideal", "Restante", "Concluído", "Escopo"], s.burn.map((x) => [x.day, x.ideal, x.remaining, x.done, x.scope])],
      [`Tarefas: ${s.sprint.name}`, ["Situação", "Chave", "Título", "Pontos"], [...s.done.map((i) => ["Concluída", i.key, i.title, i.points]), ...s.open.map((i) => ["Em aberto", i.key, i.title, i.points]), ...s.removed.map((i) => ["Removida", i.key, i.title, i.points])]],
    ] as [string, string[], unknown[][]][] : []),
  ];
}

export function exportCsv(name: string, r: ProjectReport, s?: SprintReport) {
  const text = reportTables(r, s).map(([title, head, rows]) => [title, head.map(csvCell).join(";"), ...rows.map((row) => row.map(csvCell).join(";"))].join("\r\n")).join("\r\n\r\n");
  save(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8" }), `${name}.csv`);
}

/** Os gráficos usam variáveis de cor. No papel valem sempre as do tema claro, qualquer que seja o tema da tela. */
function paperColors() {
  const probe = Object.assign(document.createElement("i"), { className: "claro" });
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const names = ["ink", "soft", "line", "edge", "ion", "tint", "alert", "card", "todo", "doing", "done"];
  const map = Object.fromEntries(names.map((n) => [n, style.getPropertyValue(`--${n}`).trim()]));
  probe.remove();
  return (value: string) => value.replace(/var\(--([a-z]+)\)/g, (all, n) => map[n] ?? all);
}

async function chartImage(svg: SVGSVGElement, paint: (v: string) => string) {
  const { width, height } = svg.getBoundingClientRect();
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.style.fontFamily = "Arial, sans-serif";
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(paint(new XMLSerializer().serializeToString(copy)))}`;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: width * 2, height: height * 2 });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL("image/png"), ratio: height / width };
}

/** Um PDF com os gráficos da tela, no formato A4. */
export async function exportPdf(name: string, title: string, subtitle: string, root: HTMLElement) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setFontSize(16).text(title, 15, 18);
  pdf.setFontSize(10).setTextColor(74, 92, 97).text(subtitle, 15, 25);
  let y = 34;
  const paint = paperColors();
  for (const figure of root.querySelectorAll<HTMLElement>("[data-chart]")) {
    // A legenda também usa SVG; o gráfico é o maior deles.
    const area = (el: Element) => el.getBoundingClientRect().width * el.getBoundingClientRect().height;
    const svg = [...figure.querySelectorAll<SVGSVGElement>("svg.recharts-surface")].sort((a, b) => area(b) - area(a))[0];
    if (!svg) continue;
    const legend = [...figure.querySelectorAll<HTMLElement>(".recharts-legend-item-text")];
    const image = await chartImage(svg, paint);
    const height = Math.min(180 * image.ratio, 95);
    const width = height / image.ratio;
    if (y + height + 22 > 285) pdf.addPage(), (y = 18);
    pdf.setTextColor(14, 27, 31).setFontSize(11).text(figure.dataset.chart!, 15, y);
    pdf.setFontSize(8).setTextColor(74, 92, 97).text(figure.dataset.note ?? "", 15, y + 4.5);
    pdf.addImage(image.data, "PNG", 15, y + 7, width, height);
    let x = 15;
    for (const item of legend) {
      pdf.setFillColor(paint(item.style.color) || "#000000").circle(x + 1.5, y + height + 9.5, 1.5, "F").setTextColor(14, 27, 31).text(item.textContent!, x + 4.5, y + height + 10.6);
      x += pdf.getTextWidth(item.textContent!) + 11;
    }
    y += height + (legend.length ? 22 : 17);
  }
  save(pdf.output("blob"), `${name}.pdf`);
}
