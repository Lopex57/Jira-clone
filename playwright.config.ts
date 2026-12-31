import { defineConfig } from "@playwright/test";

const url = "http://localhost:3100";
const database = process.env.TEST_DATABASE_URL ?? "postgresql://trama:trama@localhost:5432/trama_test";
// O banco de teste é apagado a cada execução.
if (!new URL(database).pathname.endsWith("_test")) throw new Error("TEST_DATABASE_URL precisa apontar para um banco terminado em _test.");

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  use: { baseURL: url, locale: "pt-BR", timezoneId: "America/Sao_Paulo", viewport: { width: 1440, height: 900 }, screenshot: "only-on-failure", launchOptions: { executablePath: process.env.CHROME_PATH || undefined } },
  webServer: {
    command: "npm run db:reset && npm start",
    url: `${url}/entrar`,
    timeout: 90_000,
    env: { DATABASE_URL: database, PORT: "3100", APP_URL: url, UPLOAD_DIR: "./test-results/uploads", AUTH_RATE_LIMIT: "200", SMTP_URL: "smtp://127.0.0.1:2526", MAIL_FROM: "Trama <teste@demo.local>" },
  },
});
