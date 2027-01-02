import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { call, login, PASSWORD } from "./helpers";

test("commit que cita a tarefa aparece nela sem recarregar", async ({ page, playwright }) => {
  await login(page, "gerente");
  await page.goto("/p/DEV/configuracoes?aba=github");
  await page.getByLabel("Repositório").fill("https://github.com/exemplo/loja");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByText("Falta cadastrar o aviso no GitHub.")).toBeVisible();
  const url = await page.getByLabel("Endereço").inputValue();
  const secret = await page.getByLabel("Segredo").inputValue();

  // O GitHub não tem sessão nem envia Origin.
  const github = await playwright.request.newContext();
  const send = (event: string, data: object, key = secret) => {
    const body = JSON.stringify(data);
    return github.post(url, { data: body, headers: { "Content-Type": "application/json", "X-GitHub-Event": event, "X-Hub-Signature-256": `sha256=${createHmac("sha256", key).update(body).digest("hex")}` } });
  };
  const commit = (id: string, message: string) => ({ id: id.repeat(40), message, timestamp: "2027-01-02T12:00:00-03:00", author: { name: "Lucas" } });
  const push = { repository: { full_name: "Exemplo/Loja" }, commits: [commit("a", "DEV-26: corrige o total do carrinho\n\nVer também dev-27."), commit("b", "sem tarefa"), commit("c", "DEV-99999 não existe"), commit("d", "SUP-1 é de outro projeto")] };

  expect((await call(page.request, "POST", "/projects/DEV/github", { repo: "exemplo/loja" })).status).toBe(409);
  expect((await call(page.request, "POST", "/projects/DEV/github", { repo: "loja" })).status).toBe(422);
  expect((await send("push", push, "errado")).status()).toBe(401);
  expect((await github.post(url, { data: push })).status()).toBe(401);
  expect((await send("push", { ...push, repository: { full_name: "outro/repo" } })).status()).toBe(400);
  expect((await send("ping", { repository: { full_name: "exemplo/loja" }, zen: "x" })).status()).toBe(200);
  await expect(page.getByText("Conectado.")).toBeVisible();

  await page.goto("/p/DEV/quadro?tarefa=DEV-26");
  await expect(page.getByText("na mensagem do commit e ele aparece aqui")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-live", "on");
  expect(await (await send("push", push)).json()).toEqual({ linked: 2 });
  const link = page.getByRole("link", { name: "DEV-26: corrige o total do carrinho" });
  await expect(link).toHaveAttribute("href", `https://github.com/exemplo/loja/commit/${"a".repeat(40)}`);
  // Reenvio do mesmo aviso não duplica.
  expect(await (await send("push", push)).json()).toEqual({ linked: 0 });
  expect((await call(page.request, "GET", "/issues/DEV-27")).body.commits).toHaveLength(1);

  // Quem não edita o projeto não lê o segredo.
  const member = await playwright.request.newContext({ baseURL: "http://localhost:3100" });
  await call(member, "POST", "/auth/login", { email: "camila@demo.local", password: PASSWORD });
  expect((await call(member, "GET", "/projects/DEV/github")).status).toBe(403);

  await page.goto("/p/DEV/configuracoes?aba=github");
  await expect(page.getByText("2 commits ligados a tarefas.")).toBeVisible();
  await page.getByRole("button", { name: "Desligar exemplo/loja" }).click();
  await page.getByRole("button", { name: "Desligar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "exemplo/loja" })).toBeHidden();
  expect((await send("push", push)).status()).toBe(404);
});
