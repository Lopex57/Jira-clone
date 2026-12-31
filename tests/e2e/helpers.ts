import { createServer } from "node:net";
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

/** Servidor de e-mail mínimo: guarda o texto das mensagens recebidas. */
export async function mailServer(port: number) {
  const inbox: string[] = [];
  const server = createServer((socket) => {
    let buffer = "";
    let data = false;
    socket.on("error", () => {});
    socket.write("220 teste\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      for (let end; (end = buffer.indexOf(data ? "\r\n.\r\n" : "\r\n")) >= 0; ) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + (data ? 5 : 2));
        if (data) {
          const body = line.slice(line.indexOf("\r\n\r\n") + 4);
          const kind = line.match(/Content-Transfer-Encoding: (\S+)/i)?.[1].toLowerCase();
          inbox.push(kind === "base64" ? Buffer.from(body, "base64").toString() : kind === "quoted-printable" ? body.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) : body);
          data = false;
          socket.write("250 ok\r\n");
        } else if (/^DATA/i.test(line)) {
          data = true;
          socket.write("354 ok\r\n");
        } else if (/^QUIT/i.test(line)) socket.end("221 ok\r\n");
        else socket.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  return { inbox, close: () => server.close() };
}
