import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "trama-demo-2026";
export const ORIGIN = { Origin: "http://localhost:3100" };

export async function login(page: Page, user = "admin") {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(`${user}@demo.local`);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral" })).toBeVisible();
}
export async function call(request: APIRequestContext, method: string, path: string, data?: object) {
  const res = await request.fetch(`/api${path}`, { method, data, headers: ORIGIN });
  return { status: res.status(), body: await res.json().catch(() => null) };
}
export async function drag(page: Page, from: ReturnType<Page["locator"]>, to: ReturnType<Page["locator"]>, offset = { x: 0, y: 0 }) {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + Math.min(a.height / 2, 14));
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2 + offset.x, b.y + b.height / 2 + offset.y, { steps: 14 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}
