import { expect, test } from "@playwright/test";
import { mailServer, call, drag, login, PASSWORD } from "./helpers";

test("o servidor recusa ações fora do perfil", async ({ playwright }) => {
  const as = async (user: string) => {
    const r = await playwright.request.newContext({ baseURL: "http://localhost:3100" });
    expect((await call(r, "POST", "/auth/login", { email: `${user}@demo.local`, password: PASSWORD })).status).toBe(200);
    return r;
  };
  const [viewer, member, manager] = await Promise.all(["visitante", "camila", "gerente"].map(as));
  expect((await call(viewer, "GET", "/projects/DEV/issues")).status).toBe(200);
  expect((await call(viewer, "PATCH", "/issues/DEV-26", { title: "x" })).status).toBe(403);
  expect((await call(viewer, "POST", "/issues/DEV-26/comments", { body: "x" })).status).toBe(403);
  expect((await call(viewer, "POST", "/projects/DEV/issues", { title: "x" })).status).toBe(403);
  // Projeto do qual a pessoa não participa se comporta como inexistente.
  expect((await call(viewer, "GET", "/projects/SUP")).status).toBe(404);
  expect((await call(viewer, "GET", "/issues/SUP-1")).status).toBe(404);
  expect((await call(viewer, "GET", `/search?q=${encodeURIComponent("project = SUP")}`)).body.total).toBe(0);
  expect((await call(member, "POST", "/projects", { name: "Novo", key: "NV", type: "SCRUM" })).status).toBe(403);
  expect((await call(member, "POST", "/projects/DEV/sprints", {})).status).toBe(403);
  expect((await call(member, "POST", "/people/invites", { email: "a@b.co", role: "ADMIN" })).status).toBe(403);
  expect((await call(manager, "DELETE", "/projects/DEV", { confirm: "DEV" })).status).toBe(403);

  // Outro espaço não enxerga nada deste.
  const other = await playwright.request.newContext({ baseURL: "http://localhost:3100" });
  await call(other, "POST", "/auth/register", { name: "Pessoa de Fora", email: "fora@demo.local", password: "senha-longa-1" });
  expect((await call(other, "GET", "/projects/DEV")).status).toBe(404);
  expect((await call(other, "PATCH", "/issues/DEV-26", { title: "x" })).status).toBe(404);

  // Requisição vinda de outro site é recusada.
  expect((await member.patch("/api/issues/DEV-26", { data: { title: "x" }, headers: { Origin: "https://outro.exemplo" } })).status()).toBe(403);
  expect((await member.patch("/api/issues/DEV-26", { data: { title: "x" }, headers: {} })).status()).toBe(403);
});

test("menção e movimento chegam a outra pessoa em tempo real", async ({ browser }) => {
  const [a, b] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [rafael, camila] = await Promise.all([a.newPage(), b.newPage()]);
  await login(rafael, "gerente");
  await login(camila, "camila");
  await camila.goto("/p/DEV/quadro");
  await expect(camila.locator("html")).toHaveAttribute("data-live", "on");
  await expect(camila.locator('[data-card="DEV-28"]')).toBeVisible();
  await rafael.goto("/p/DEV/quadro");
  await drag(rafael, rafael.locator('[data-card="DEV-28"]'), rafael.locator('[data-column="In Review"]'));
  // Sem recarregar a página da Camila.
  await expect(camila.locator('[data-column="In Review"] [data-card="DEV-28"]')).toBeVisible();
  await rafael.goto("/p/DEV/quadro?tarefa=DEV-28");
  await rafael.getByLabel("Novo comentário").fill("@Cam");
  await rafael.getByRole("button", { name: "Camila Teixeira" }).last().click();
  await rafael.getByLabel("Novo comentário").press("End");
  await rafael.getByLabel("Novo comentário").pressSequentially("pode revisar?");
  await rafael.getByRole("button", { name: "Comentar" }).click();
  await camila.getByRole("button", { name: /Notificações, [1-9]/ }).click();
  await camila.getByText(/Rafael Nogueira mencionou você em DEV-28/).click();
  await expect(camila.getByRole("dialog").getByText("pode revisar?")).toBeVisible();
  await Promise.all([a.close(), b.close()]);
});

test("automação executa e deixa registro", async ({ page }) => {
  await login(page);
  const id = (await call(page.request, "GET", "/projects/DEV")).body.statuses.find((s: { name: string }) => s.name === "Done").id;
  expect((await call(page.request, "PATCH", "/issues/DEV-27", { statusId: id })).status).toBe(200);
  await page.goto("/p/DEV/automacoes");
  await page.getByText("Execuções recentes (1)").first().click();
  await expect(page.getByText("DEV-27")).toBeVisible();
});

test("fluxo restrito, ciclo de dependências e chave estável", async ({ page }) => {
  await login(page);
  const { statuses } = (await call(page.request, "GET", "/projects/SUP")).body;
  const [todo, doing, , done] = statuses.map((s: { id: string }) => s.id);
  await call(page.request, "PUT", "/projects/SUP/workflow", { restricted: true, transitions: [{ fromId: todo, toId: doing }] });
  expect((await call(page.request, "PATCH", "/issues/SUP-9", { statusId: done })).status).toBe(400);
  expect((await call(page.request, "PATCH", "/issues/SUP-9", { statusId: doing })).status).toBe(200);
  await call(page.request, "POST", "/issues/SUP-9/dependencies", { blocker: "SUP-10" });
  expect((await call(page.request, "POST", "/issues/SUP-10/dependencies", { blocker: "SUP-9" })).status).toBe(400);
  // O número de uma tarefa excluída nunca é reaproveitado, nem com criações simultâneas.
  const first = (await call(page.request, "POST", "/projects/SUP/issues", { title: "a" })).body.key;
  await call(page.request, "DELETE", `/issues/${first}`);
  const keys = await Promise.all([1, 2, 3, 4, 5].map(async (n) => (await call(page.request, "POST", "/projects/SUP/issues", { title: `t${n}` })).body.key));
  expect(new Set([first, ...keys]).size).toBe(6);
});

test("cronograma e calendário alteram datas ao arrastar", async ({ page }) => {
  await login(page);
  await page.goto("/p/CAMP/cronograma");
  const due = async (key: string) => (await call(page.request, "GET", `/issues/${key}`)).body.dueDate;
  const before = await due("CAMP-6");
  const bar = page.locator('[data-bar="CAMP-6"]');
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 45, box.y + 10, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => due("CAMP-6")).not.toBe(before);
  await page.goto("/p/CAMP/calendario");
  await page.getByRole("button", { name: "Próximo" }).click();
  const chip = page.locator('[data-card="CAMP-7"]');
  const target = page.locator("[data-day$='-20']");
  await drag(page, chip, target);
  await expect(target.locator('[data-card="CAMP-7"]')).toBeVisible();
  await expect.poll(() => due("CAMP-7")).toMatch(/-20$/);
});

test("convite e redefinição de senha", async ({ page, browser }) => {
  await login(page);
  await page.goto("/equipe");
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  await page.getByLabel("E-mail").fill("nova@demo.local");
  await page.getByRole("button", { name: "Criar convite" }).click();
  const link = await page.getByLabel("Link do convite").inputValue();
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await guest.getByLabel("Nome").fill("Nova Pessoa");
  await guest.getByLabel("Senha").fill("senha-longa-1");
  await guest.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(guest.getByRole("heading", { name: "Visão geral" })).toBeVisible();
  await guest.goto(link);
  await expect(guest.getByText(/expirou ou já foi usado/)).toBeVisible();
  const forgot = async (email: string) => {
    await guest.goto("/recuperar");
    await guest.getByLabel("E-mail").fill(email);
    await guest.getByRole("button", { name: "Enviar link" }).click();
  };
  // Sem servidor de e-mail, a tela não promete uma mensagem que não vai chegar.
  await forgot("nova@demo.local");
  await expect(guest.getByText("O e-mail não foi enviado")).toBeVisible();
  const mail = await mailServer(2526);
  await forgot("ninguem@demo.local");
  await expect(guest.getByText("Confira seu e-mail")).toBeVisible();
  expect(mail.inbox).toHaveLength(0);
  await forgot("nova@demo.local");
  await expect(guest.getByText("Confira seu e-mail")).toBeVisible();
  expect(mail.inbox).toHaveLength(1);
  const reset = mail.inbox[0].match(/https?:\/\/\S+\/redefinir\?token=\S+/)![0];
  mail.close();
  await guest.goto(reset);
  await guest.getByLabel(/senha/i).first().fill("senha-nova-22");
  await guest.getByRole("button", { name: /senha/i }).click();
  await expect(guest.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await guest.getByLabel("E-mail").fill("nova@demo.local");
  await guest.getByLabel("Senha").fill("senha-nova-22");
  await guest.getByRole("button", { name: "Entrar" }).click();
  await expect(guest.getByRole("heading", { name: "Visão geral" })).toBeVisible();
});

for (const [name, width, height] of [["celular", 390, 844], ["tablet", 820, 1180]] as const) {
  test(`funciona em ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await login(page);
    for (const path of ["/", "/projetos", "/p/DEV/quadro", "/p/DEV/backlog", "/p/DEV/sprints", "/p/DEV/lista", "/p/DEV/cronograma", "/p/DEV/calendario", "/p/DEV/relatorios", "/p/DEV/configuracoes?aba=colunas", "/busca", "/equipe"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForTimeout(400);
      expect(await page.locator("#conteudo").evaluate((el) => el.scrollWidth - el.clientWidth), `${path} transborda`).toBeLessThanOrEqual(1);
    }
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await page.getByRole("link", { name: "Projetos", exact: true }).click();
    await expect(page).toHaveURL(/projetos/);
    await page.getByRole("button", { name: "Criar", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Título", { exact: true }).fill(`Criada em ${name}`);
    await page.getByRole("dialog").getByRole("button", { name: "Criar tarefa" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("tema escuro segue o aparelho e guarda a escolha", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  await page.goto("/entrar");
  const html = page.locator("html");
  await expect(html).toHaveClass(/escuro/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).not.toHaveClass(/escuro/);
  await login(page);
  await page.getByRole("button", { name: "Usar tema escuro" }).click();
  await expect(html).toHaveClass(/escuro/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Usar tema claro" })).toBeVisible();
  await expect(html).toHaveClass(/escuro/);
  await context.close();
});
