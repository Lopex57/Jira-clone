import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { drag } from "./helpers";

/** Caminho completo de uma conta nova: itens 1 a 14, 16, 18 e 19 da especificação. */
test.describe.configure({ mode: "serial" });
let page: Page;
const card = (key: string) => page.locator(`[data-card="${key}"]`);
const column = (name: string) => page.locator(`[data-column="${name}"]`);
const dialog = () => page.getByRole("dialog").last();

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(() => page.close());

test("cadastra, sai e entra de novo", async () => {
  await page.goto("/cadastro");
  await page.getByLabel("Nome", { exact: true }).fill("Helena Prado");
  await page.getByLabel("E-mail").fill("helena@demo.local");
  await page.getByLabel("Senha").fill("curta");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Use pelo menos 8 caracteres.")).toBeVisible();
  await page.getByLabel("Senha").fill("senha-longa-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral" })).toBeVisible();
  await page.getByRole("button", { name: "Sua conta" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/entrar/);
  await page.goto("/projetos");
  await expect(page).toHaveURL(/entrar/);
  await page.getByLabel("E-mail").fill("helena@demo.local");
  await page.getByLabel("Senha").fill("errada-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await page.getByLabel("Senha").fill("senha-longa-1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral" })).toBeVisible();
});

test("cria projeto", async () => {
  await page.goto("/projetos");
  await page.getByRole("button", { name: "Criar projeto" }).click();
  await dialog().getByLabel("Nome").fill("Portal Novo");
  await expect(dialog().getByLabel("Chave")).toHaveValue("PN");
  await dialog().getByRole("button", { name: "Criar projeto" }).click();
  await expect(page.getByText("Nenhum sprint ativo")).toBeVisible();
});

test("cria tarefas com identificador sequencial", async () => {
  for (const title of ["Montar cabeçalho", "Montar rodapé", "Revisar textos"]) {
    await page.locator("body").press("c");
    await dialog().getByLabel("Título", { exact: true }).fill(title);
    await dialog().getByLabel("Story points").fill("3");
    await dialog().getByRole("button", { name: "Criar tarefa" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.goto("/p/PN/backlog");
  for (const key of ["PN-1", "PN-2", "PN-3"]) await expect(card(key)).toBeVisible();
});

test("edita, atribui e muda a prioridade; tudo persiste ao recarregar", async () => {
  await page.goto("/p/PN/backlog?tarefa=PN-1");
  await page.getByLabel("Título", { exact: true }).fill("Montar cabeçalho fixo");
  await page.getByLabel("Título", { exact: true }).press("Enter");
  await dialog().getByLabel("Responsável").selectOption({ label: "Helena Prado" });
  await dialog().getByLabel("Prioridade", { exact: false }).last().selectOption("HIGHEST");
  await dialog().getByRole("button", { name: "Editar" }).click();
  await page.locator(".ProseMirror").fill("Texto da descrição");
  await dialog().getByRole("button", { name: "Salvar" }).click();
  await expect(dialog().locator(".rich", { hasText: "Texto da descrição" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Título", { exact: true })).toHaveValue("Montar cabeçalho fixo");
  await expect(dialog().getByLabel("Responsável").locator("option:checked")).toHaveText("Helena Prado");
  await expect(dialog().getByText("Texto da descrição")).toBeVisible();
  await page.getByRole("tab", { name: "Histórico" }).click();
  await expect(dialog().getByText("alterou a prioridade de Medium para Highest")).toBeVisible();
});

test("comenta, edita e exclui o comentário", async () => {
  await page.getByRole("tab", { name: /Comentários/ }).click();
  await page.getByLabel("Novo comentário").fill("Primeira versão pronta");
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(dialog().getByText("Primeira versão pronta", { exact: true })).toBeVisible();
  await dialog().getByRole("article").getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Editar comentário").fill("Versão revisada");
  await dialog().getByRole("article").getByRole("button", { name: "Salvar" }).click();
  await expect(dialog().getByText("Versão revisada", { exact: true })).toBeVisible();
  await dialog().getByRole("article").getByRole("button", { name: "Excluir" }).click();
  await dialog().getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByText("Nenhum comentário ainda.")).toBeVisible();
});

test("anexa arquivo e recusa formato perigoso", async () => {
  await page.getByLabel("Arquivo para anexar").setInputFiles({ name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("conteúdo") });
  await expect(dialog().getByText("notas.txt", { exact: true })).toBeVisible();
  await page.getByLabel("Arquivo para anexar").setInputFiles({ name: "x.html", mimeType: "image/png", buffer: Buffer.from("<script>1</script>") });
  await expect(page.getByText(/Formato não aceito/)).toBeVisible();
});

test("planeja o sprint arrastando e o inicia", async () => {
  await page.goto("/p/PN/backlog");
  await page.getByRole("button", { name: "Criar sprint" }).click();
  const sprint = page.locator('[data-list="PN Sprint 1"]');
  await expect(sprint).toBeVisible();
  for (const key of ["PN-1", "PN-2"]) {
    await drag(page, page.getByRole("button", { name: `Mover ${key}` }), sprint);
    await expect(sprint.locator(`[data-card="${key}"]`)).toBeVisible();
  }
  await expect(sprint.getByText("2 tarefas, 6 pontos")).toBeVisible();
  await page.reload();
  await expect(sprint.locator('[data-card="PN-2"]')).toBeVisible();
  await sprint.getByRole("button", { name: "Iniciar sprint" }).click();
  await dialog().getByLabel("Objetivo").fill("Entregar a estrutura");
  await dialog().getByRole("button", { name: "Iniciar sprint" }).click();
  await expect(sprint.getByText(/, ativo/)).toBeVisible();
});

test("move o cartão no quadro, reordena e persiste", async () => {
  await page.goto("/p/PN/quadro");
  await drag(page, card("PN-1"), column("In Progress"));
  await expect(column("In Progress").locator('[data-card="PN-1"]')).toBeVisible();
  await expect.poll(async () => { await page.reload(); await expect(card("PN-1")).toBeVisible(); return column("In Progress").locator('[data-card="PN-1"]').count(); }).toBe(1);
  await drag(page, card("PN-2"), card("PN-1"), { x: 0, y: -30 });
  await expect(column("In Progress").locator("[data-card]")).toHaveCount(2);
  await page.waitForTimeout(500);
  const before = await column("In Progress").locator("[data-card]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.card));
  await page.reload();
  await expect(column("In Progress").locator("[data-card]")).toHaveCount(2);
  expect(await column("In Progress").locator("[data-card]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.card))).toEqual(before);
  await drag(page, card("PN-1"), column("Done"));
  await expect(column("Done").locator('[data-card="PN-1"]')).toBeVisible();
});

test("move o cartão só pelo teclado", async () => {
  await card("PN-2").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await expect(column("In Progress").locator('[data-card="PN-2"]')).toHaveCount(0);
});

test("conclui o sprint e envia o que sobrou para um novo", async () => {
  await page.getByRole("button", { name: "Concluir sprint" }).click();
  await expect(dialog().getByText("1 concluídas e 1 em aberto.")).toBeVisible();
  await dialog().getByLabel("Mover tarefas em aberto para").selectOption("new");
  await dialog().getByRole("button", { name: "Concluir sprint" }).click();
  await page.goto("/p/PN/backlog");
  await expect(page.locator('[data-list="PN Sprint 2"] [data-card="PN-2"]')).toBeVisible();
});

test("gera relatório com os dados do sprint e exporta", async () => {
  await page.goto("/p/PN/relatorios");
  await expect(page.getByText("Planejado: 6 pontos. Concluído: 3.")).toBeVisible();
  await expect(page.getByText("Não concluídas (1)")).toBeVisible();
  for (const [button, ext] of [["Exportar CSV", ".csv"], ["Exportar PDF", ".pdf"]]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: button }).click();
    const file = await download;
    expect(file.suggestedFilename()).toContain(ext);
    const bytes = await readFile((await file.path())!);
    if (ext === ".csv") expect(bytes.toString()).toContain("PN Sprint 1;6;3");
    else {
      // Cada imagem precisa ter a proporção de um gráfico, não a de um ícone de legenda.
      const sizes = [...bytes.toString("latin1").matchAll(/\/Subtype \/Image\s+\/Width (\d+)\s+\/Height (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      expect(sizes.length).toBeGreaterThanOrEqual(8);
      for (const [w, h] of sizes) expect(w > 600 && h > 300, `${w}x${h}`).toBe(true);
    }
  }
});

test("pesquisa por texto, identificador e consulta", async () => {
  await page.getByRole("combobox", { name: "Buscar tarefas e projetos" }).fill("PN-3");
  await page.getByRole("option", { name: /Revisar textos/ }).click();
  await expect(page.getByLabel("Título", { exact: true })).toHaveValue("Revisar textos");
  await page.goto("/busca");
  await page.getByRole("button", { name: "Escrever consulta" }).click();
  await page.getByLabel("Consulta", { exact: true }).fill('project = "PN" AND status = "Done"');
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.locator("[data-result]")).toHaveCount(1);
  await expect(page.locator('[data-result="PN-1"]')).toBeVisible();
  await page.getByLabel("Consulta", { exact: true }).fill("cor = azul");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText(/Campo desconhecido/)).toBeVisible();
});

test("navega por todas as seções sem erro", async () => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/p/PN/resumo");
  for (const name of ["Resumo", "Quadro", "Backlog", "Sprints", "Lista de tarefas", "Cronograma", "Calendário", "Relatórios", "Componentes", "Versões", "Automações", "Configurações"]) {
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
