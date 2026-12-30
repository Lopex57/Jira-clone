/** Dados de demonstração. Recusa-se a rodar em um banco que já tem usuários. */
import { hashPassword } from "@/server/auth";
import { db } from "@/server/db";
import { addDays, fromDay, localDay } from "@/lib/dates";
import type { IssueTypeName, PriorityName } from "@/lib/labels";
import type { Role, Sprint, User } from "@/generated/prisma/client";

const today = localDay();
const at = (offset: number, hour = 13) => new Date(Math.min(fromDay(addDays(today, offset)).getTime() + hour * 3_600_000, Date.now() - 60_000));

/** Gerador com semente fixa: os dados saem iguais em toda execução. */
let state = 42;
const random = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);

const PEOPLE: [string, string, string, string, Role][] = [
  ["Marina Duarte", "admin", "Diretora de produto", "#7A3B5E", "ADMIN"],
  ["Rafael Nogueira", "gerente", "Gerente de projeto", "#2F6F73", "MANAGER"],
  ["Camila Teixeira", "camila", "Desenvolvedora", "#A65A1F", "MEMBER"],
  ["Bruno Sampaio", "bruno", "Desenvolvedor", "#4B5AA3", "MEMBER"],
  ["Iara Monteiro", "iara", "Designer", "#3F7D55", "MEMBER"],
  ["Otávio Prado", "visitante", "Cliente", "#6B7A1E", "VIEWER"],
];
const EPICS: [string, number, number, [string, IssueTypeName, number][]][] = [
  ["Checkout em uma página", -75, 6, [["Desenhar o fluxo de compra em uma etapa", "STORY", 5], ["Unificar endereço e entrega", "STORY", 5], ["Calcular frete ao digitar o CEP", "STORY", 8], ["Total não atualiza ao remover um item", "BUG", 3], ["Salvar o carrinho para depois", "STORY", 5], ["Validar cupom sem recarregar a página", "TASK", 3], ["Botão de pagar fica escondido no celular", "BUG", 2], ["Medir abandono por etapa", "TASK", 3]]],
  ["Pagamento por Pix", -48, 16, [["Gerar cobrança com código copia e cola", "STORY", 8], ["Confirmar pagamento por notificação do banco", "STORY", 8], ["Expirar cobranças depois de 30 minutos", "TASK", 3], ["Cobrança duplicada ao tocar duas vezes", "BUG", 5], ["Conciliar recebimentos do dia", "TASK", 5], ["Mostrar o tempo restante para pagar", "STORY", 2], ["Devolver valores pelo painel", "STORY", 8]]],
  ["Área do cliente", -30, 45, [["Listar pedidos com situação da entrega", "STORY", 5], ["Reenviar nota fiscal por e-mail", "TASK", 2], ["Trocar endereço antes do envio", "STORY", 5], ["Solicitar devolução com foto", "STORY", 8], ["Datas aparecem com um dia a menos", "BUG", 2], ["Favoritar produtos", "STORY", 3]]],
  ["Velocidade da loja", -20, 60, [["Comprimir imagens no envio", "TASK", 3], ["Guardar a vitrine em memória", "TASK", 5], ["Reduzir consultas da página de produto", "TASK", 5], ["Busca demora com termos curtos", "BUG", 5], ["Definir metas de tempo de resposta", "TASK", 1]]],
];
const LOOSE: [string, IssueTypeName, number][] = [["Atualizar bibliotecas com falhas conhecidas", "TASK", 3], ["Documentar a publicação de versões", "TASK", 2], ["Erro ao exportar a lista de pedidos", "BUG", 3], ["Revisar textos de e-mail", "TASK", 1], ["Testar leitura de tela no carrinho", "TASK", 3], ["Limpar registros antigos do banco", "TASK", 2]];
const PRIORITY: PriorityName[] = ["MEDIUM", "HIGH", "MEDIUM", "LOW", "HIGHEST", "MEDIUM", "HIGH", "LOWEST"];

async function main() {
  if (await db.user.count()) {
    console.log("O banco já tem usuários; nada foi alterado. Use npm run db:reset para recomeçar.");
    return;
  }
  const passwordHash = await hashPassword("trama-demo-2026");
  const workspace = await db.workspace.create({ data: { name: "Loja Araucária", createdAt: at(-90) } });
  const users: User[] = [];
  for (const [name, login, jobTitle, avatarColor, role] of PEOPLE) {
    users.push(await db.user.create({ data: { name, email: `${login}@demo.local`, jobTitle, avatarColor, passwordHash, createdAt: at(-90), memberships: { create: { workspaceId: workspace.id, role } } } }));
  }
  const [marina, rafael, camila, bruno, iara, otavio] = users;
  const devs = [camila, bruno, iara];

  const project = async (key: string, name: string, description: string, type: "SCRUM" | "KANBAN" | "TASKS", icon: string, color: string, methodology: string, people: typeof users) => {
    const p = await db.project.create({
      data: {
        workspaceId: workspace.id, key, name, description, type, icon, color, methodology, leadId: rafael.id, createdAt: at(-85),
        members: { create: people.map((u) => ({ userId: u.id, role: u === rafael ? "MANAGER" as const : u === otavio ? "VIEWER" as const : "MEMBER" as const })) },
        statuses: { create: [{ name: "To Do", category: "TODO", position: 0 }, { name: "In Progress", category: "DOING", position: 1, wipLimit: type === "KANBAN" ? 4 : null }, { name: "In Review", category: "DOING", position: 2 }, { name: "Done", category: "DONE", position: 3 }] },
        workflow: { create: {} },
      },
      include: { statuses: { orderBy: { position: "asc" } } },
    });
    await db.activityLog.create({ data: { projectId: p.id, actorId: rafael.id, action: "project.created", toValue: name, createdAt: at(-85) } });
    return p;
  };
  type P = Awaited<ReturnType<typeof project>>;

  const counters = new Map<string, number>();
  /** Cria a tarefa e o histórico de status coerente com as datas. path = dias em que entrou em cada coluna. */
  async function issue(p: P, title: string, type: IssueTypeName, o: { created: number; path?: number[]; points?: number; priority?: PriorityName; assignee?: string; epicId?: string; parentId?: string; sprintId?: string; start?: number; due?: number; versionId?: string; labels?: string[]; componentIds?: string[]; description?: string }) {
    const number = (counters.get(p.id) ?? 0) + 1;
    counters.set(p.id, number);
    const path = o.path ?? [];
    const status = p.statuses[path.length];
    const reporter = number % 3 ? rafael : marina;
    const row = await db.issue.create({
      data: {
        projectId: p.id, number, title, type, statusId: status.id, priority: o.priority ?? "MEDIUM", storyPoints: o.points, assigneeId: o.assignee, reporterId: reporter.id, epicId: o.epicId, parentId: o.parentId, sprintId: o.sprintId, versionId: o.versionId,
        startDate: o.start === undefined ? null : fromDay(addDays(today, o.start)), dueDate: o.due === undefined ? null : fromDay(addDays(today, o.due)), rank: number * 1024, createdAt: at(o.created, 12), resolvedAt: status.category === "DONE" ? at(path[2], 17) : null, description: o.description ?? "",
        labels: { create: (o.labels ?? []).map((name) => ({ label: { connectOrCreate: { where: { workspaceId_name: { workspaceId: workspace.id, name } }, create: { workspaceId: workspace.id, name } } } })) },
        components: { create: (o.componentIds ?? []).map((componentId) => ({ componentId })) },
      },
    });
    await db.activityLog.create({ data: { projectId: p.id, issueId: row.id, actorId: reporter.id, action: "issue.created", toId: p.statuses[0].id, toValue: "To Do", createdAt: at(o.created, 12) } });
    for (const [i, day] of path.entries()) {
      await db.activityLog.create({ data: { projectId: p.id, issueId: row.id, actorId: o.assignee ?? rafael.id, action: "issue.updated", field: "status", fromId: p.statuses[i].id, fromValue: p.statuses[i].name, toId: p.statuses[i + 1].id, toValue: p.statuses[i + 1].name, createdAt: at(day, 14 + i * 1.5) } });
    }
    return row;
  }

  // ---- Projeto Scrum
  const dev = await project("DEV", "Loja virtual", "Compra, pagamento e acompanhamento de pedidos da loja.", "SCRUM", "bag", "#7A3B5E", "Sprints de duas semanas", users);
  const components = await Promise.all([["Interface", "Telas da loja e do painel"], ["Pagamentos", "Cobrança e conciliação"], ["Entregas", "Frete e rastreio"]].map(([name, description]) => db.component.create({ data: { projectId: dev.id, name, description } })));
  const v1 = await db.projectVersion.create({ data: { projectId: dev.id, name: "1.4", description: "Novo checkout", releaseDate: fromDay(addDays(today, -21)), releasedAt: at(-21) } });
  const v2 = await db.projectVersion.create({ data: { projectId: dev.id, name: "1.5", description: "Pix e área do cliente", releaseDate: fromDay(addDays(today, 20)) } });

  const epics = [];
  for (const [title, start, due] of EPICS) epics.push(await issue(dev, title, "EPIC", { created: start - 4, start, due, assignee: rafael.id, path: start < -40 ? [start] : [], priority: "HIGH" }));
  const pool = EPICS.flatMap(([, , , items], e) => items.map((i) => [...i, e] as const));
  const sprints: Sprint[] = [];
  const goals = ["Primeira versão do checkout em uma página", "Reduzir falhas no carrinho e iniciar o Pix", "Cobrança por Pix de ponta a ponta", "Confirmar pagamentos automaticamente e abrir a área do cliente"];
  for (let n = 0; n < 4; n++) {
    const start = -50 + n * 14;
    const done = n < 3;
    sprints.push(await db.sprint.create({ data: { projectId: dev.id, name: `DEV Sprint ${n + 1}`, goal: goals[n], state: done ? "COMPLETED" : "ACTIVE", startDate: fromDay(addDays(today, start)), endDate: fromDay(addDays(today, start + 13)), startedAt: at(start, 12), completedAt: done ? at(start + 13, 20) : null, createdAt: at(start - 3) } }));
  }
  const next = await db.sprint.create({ data: { projectId: dev.id, name: "DEV Sprint 5", goal: "", createdAt: at(-1) } });

  const made: Awaited<ReturnType<typeof issue>>[] = [];
  let cursor = 0;
  for (const [n, size] of [6, 6, 5, 7].entries()) {
    const start = -50 + n * 14;
    let committed = 0;
    for (let k = 0; k < size; k++, cursor++) {
      const [title, type, points, epic] = pool[cursor];
      const finish = start + 3 + Math.floor((k / size) * 9 + random() * 2);
      // Sprint atual, no dia 9: três concluídas, uma em revisão, duas em andamento, uma por fazer.
      const path = n < 3 ? [start + Math.max(0, finish - start - 4), finish - 1, finish] : [[-7, -6, -5], [-6, -4, -3], [-5, -2, -1], [-3, -1], [-2], [-1], []][k];
      const row = await issue(dev, title, type, { created: start - 6 - Math.floor(random() * 8), path, points, priority: PRIORITY[cursor % 8], assignee: devs[cursor % 3].id, epicId: epics[epic].id, sprintId: sprints[n].id, start, due: n < 3 ? start + 12 : [-3, -1, 0, -1, 1, 3, 4][k], versionId: n < 2 ? v1.id : v2.id, labels: type === "BUG" ? ["cliente"] : k % 3 === 0 ? ["mobile"] : [], componentIds: [components[epic === 1 ? 1 : k % 2 ? 2 : 0].id], description: type === "BUG" ? "<p><strong>Como reproduzir</strong></p><ol><li><p>Abra a loja no celular.</p></li><li><p>Siga até o pagamento.</p></li></ol><p>O resultado difere do valor esperado.</p>" : "<p>Pronto quando:</p><ul><li><p>funcionar no celular e no computador;</p></li><li><p>houver teste automatizado do caminho principal.</p></li></ul>" });
      await db.sprintIssue.create({ data: { sprintId: sprints[n].id, issueId: row.id, addedAt: at(start - 1) } });
      committed += points;
      made.push(row);
    }
    // Trabalho que não terminou no sprint em que foi planejado.
    const slipped = [3, 0, 5, 0][n];
    if (slipped) {
      const carried = await db.issue.findFirstOrThrow({ where: { sprintId: sprints[n].id, storyPoints: { lte: slipped } }, orderBy: { number: "desc" } });
      await db.sprintIssue.updateMany({ where: { issueId: carried.id }, data: { removedAt: at(start + 13, 20) } });
      await db.sprintIssue.create({ data: { issueId: carried.id, sprintId: sprints[n + 1].id, addedAt: at(start + 13, 20) } });
      const finish = start + 14 + 3;
      await db.issue.update({ where: { id: carried.id }, data: { sprintId: sprints[n + 1].id, resolvedAt: at(finish, 17) } });
      await db.activityLog.updateMany({ where: { issueId: carried.id, toValue: { in: ["In Review", "Done"] }, field: "status" }, data: { createdAt: at(finish, 17) } });
      await db.sprint.update({ where: { id: sprints[n].id }, data: { committedPoints: committed, completedPoints: committed - (carried.storyPoints ?? 0) } });
    }
    const members = await db.sprintIssue.findMany({ where: { sprintId: sprints[n].id }, include: { issue: true } });
    const total = members.reduce((t, m) => t + (m.issue.storyPoints ?? 0), 0);
    const completedPoints = members.filter((m) => !m.removedAt).reduce((t, m) => t + (m.issue.storyPoints ?? 0), 0);
    await db.sprint.update({ where: { id: sprints[n].id }, data: { committedPoints: total, completedPoints: n < 3 ? completedPoints : null } });
    await db.activityLog.create({ data: { projectId: dev.id, actorId: rafael.id, action: "sprint.started", toValue: sprints[n].name, createdAt: at(start, 12) } });
    if (n < 3) await db.activityLog.create({ data: { projectId: dev.id, actorId: rafael.id, action: "sprint.completed", toValue: sprints[n].name, createdAt: at(start + 13, 20) } });
  }
  for (; cursor < pool.length; cursor++) {
    const [title, type, points, epic] = pool[cursor];
    const planned = cursor % 2 === 0;
    const row = await issue(dev, title, type, { created: -16 + (cursor % 12), points: cursor % 5 ? points : undefined, priority: PRIORITY[cursor % 8], epicId: epics[epic].id, assignee: planned ? devs[cursor % 3].id : undefined, sprintId: planned ? next.id : undefined, versionId: v2.id, ...(epic > 1 && { start: 6 + (cursor % 4) * 3, due: 14 + (cursor % 5) * 4 }) });
    if (planned) await db.sprintIssue.create({ data: { sprintId: next.id, issueId: row.id, addedAt: at(-1) } });
    made.push(row);
  }
  for (const [i, [title, type, points]] of LOOSE.entries()) await issue(dev, title, type, { created: -12 + i, points, priority: PRIORITY[(i + 3) % 8], due: i === 2 ? -2 : undefined, assignee: i === 2 ? bruno.id : undefined });

  const active = made.filter((i) => i.sprintId === sprints[3].id && !i.resolvedAt);
  for (const [k, title] of ["Escrever testes da confirmação", "Tratar resposta repetida do banco", "Registrar falhas de comunicação"].entries()) {
    const sub = await issue(dev, title, "SUBTASK", { created: -6, parentId: active[0].id, sprintId: sprints[3].id, assignee: devs[k].id, path: k === 0 ? [-3, -2, -1] : k === 1 ? [-1] : [] });
    await db.sprintIssue.create({ data: { sprintId: sprints[3].id, issueId: sub.id, addedAt: at(-6) } });
  }
  await db.issueDependency.createMany({ data: [{ blockerId: active[0].id, blockedId: active[1].id }, { blockerId: epics[0].id, blockedId: epics[1].id }, { blockerId: epics[1].id, blockedId: epics[2].id }] });
  const comments: [number, (typeof users)[number], string, number][] = [[0, bruno, "A notificação do banco chega repetida em cerca de um a cada vinte casos. Vou ignorar as repetidas pelo identificador.", -3], [0, rafael, "@Bruno Sampaio boa. Registre também o horário da primeira, para a conciliação.", -2], [1, iara, "Deixei a tela de espera com o tempo restante bem visível.", -2], [2, camila, "Depende da confirmação automática para testar de ponta a ponta.", -1]];
  for (const [i, author, body, day] of comments) {
    await db.comment.create({ data: { issueId: active[i % active.length].id, authorId: author.id, body, createdAt: at(day, 15), updatedAt: at(day, 15) } });
    await db.activityLog.create({ data: { projectId: dev.id, issueId: active[i % active.length].id, actorId: author.id, action: "comment.created", createdAt: at(day, 15) } });
  }
  await db.notification.create({ data: { userId: bruno.id, projectId: dev.id, issueId: active[0].id, type: "mention", title: `Rafael Nogueira mencionou você em DEV-${active[0].number}: ${active[0].title}`, link: `/p/DEV/resumo?tarefa=DEV-${active[0].number}`, createdAt: at(-2, 15) } });
  await db.automation.createMany({ data: [
    { projectId: dev.id, name: "Avisar conclusão", trigger: "ISSUE_DONE", actions: [{ type: "NOTIFY_ASSIGNEE" }, { type: "NOTIFY_REPORTER" }] },
    { projectId: dev.id, name: "Prioridade máxima vai ao gerente", trigger: "PRIORITY_CHANGED", conditions: [{ field: "priority", op: "eq", value: "HIGHEST" }], actions: [{ type: "NOTIFY_LEAD" }] },
    { projectId: dev.id, name: "Atraso avisa o gerente", trigger: "ISSUE_OVERDUE", actions: [{ type: "NOTIFY_LEAD" }] },
    { projectId: dev.id, name: "Registrar início de sprint", trigger: "SPRINT_STARTED", actions: [{ type: "LOG_EVENT" }] },
  ] });

  // ---- Projeto Kanban
  const sup = await project("SUP", "Suporte da loja", "Pedidos de ajuda que chegam dos clientes e do time comercial.", "KANBAN", "compass", "#2F6F73", "Fluxo contínuo", [rafael, camila, bruno, marina]);
  const tickets: [string, IssueTypeName, number, number[], PriorityName][] = [
    ["Cliente não recebe o e-mail de confirmação", "BUG", -28, [-27, -26, -25], "HIGH"], ["Liberar acesso ao novo atendente", "TASK", -24, [-23, -23, -22], "MEDIUM"], ["Pedido aparece duas vezes no painel", "BUG", -19, [-18, -15, -14], "HIGHEST"], ["Corrigir preço do kit de inverno", "TASK", -13, [-12, -12, -11], "HIGH"], ["Nota fiscal com endereço antigo", "BUG", -9, [-8, -6, -5], "MEDIUM"],
    ["Rastreio parado há três dias", "BUG", -6, [-4, -1], "HIGH"], ["Devolução sem estorno", "BUG", -4, [-2], "HIGHEST"], ["Exportar lista de clientes inativos", "TASK", -3, [-1], "LOW"], ["Dúvida sobre prazo na região Norte", "TASK", -2, [], "MEDIUM"], ["Trocar o telefone do rodapé", "TASK", -1, [], "LOWEST"],
  ];
  for (const [i, [title, type, created, path, priority]] of tickets.entries()) await issue(sup, title, type, { created, path, priority, assignee: [camila, bruno][i % 2].id, due: created + 7, labels: ["cliente"] });

  // ---- Projeto de tarefas
  const mkt = await project("CAMP", "Campanha de verão", "Preparação da campanha com data fixa de lançamento.", "TASKS", "megaphone", "#A65A1F", "", [rafael, iara, marina, otavio]);
  const steps: [string, number[], number][] = [["Definir público e verba", [-14, -12, -11], -11], ["Escolher produtos em destaque", [-9, -8, -7], -6], ["Criar peças para redes sociais", [-4], 3], ["Escrever textos dos e-mails", [-2], 5], ["Aprovar peças com a diretoria", [], 8], ["Agendar publicações", [], 12], ["Publicar a página da campanha", [], 15]];
  for (const [title, path, due] of steps) await issue(mkt, title, "TASK", { created: -18, path, due, start: due - 5, assignee: iara.id, priority: "MEDIUM" });

  for (const [id, count] of counters) await db.project.update({ where: { id }, data: { issueCounter: count } });
  await db.projectFavorite.createMany({ data: users.slice(0, 5).map((u) => ({ userId: u.id, projectId: dev.id })) });
  console.log(`Demonstração criada: 3 projetos, ${[...counters.values()].reduce((a, b) => a + b, 0)} tarefas, ${users.length} pessoas.`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
