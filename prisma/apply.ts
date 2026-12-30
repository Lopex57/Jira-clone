/**
 * Aplica as migrações de prisma/migrations usando apenas o driver do PostgreSQL.
 * Grava em _prisma_migrations no formato do Prisma, então `prisma migrate deploy`
 * e este comando podem ser usados no mesmo banco. Útil em redes que bloqueiam
 * o download do motor de migrações do Prisma.
 */
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

async function main() {
  const dir = join(process.cwd(), "prisma/migrations");
  const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  if (process.argv.includes("--reset")) {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  await client.query(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    id VARCHAR(36) PRIMARY KEY, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ,
    migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0)`);
  const done = new Set(
    (await client.query('SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL')).rows.map(
      (r) => r.migration_name,
    ),
  );
  for (const name of readdirSync(dir).sort()) {
    const file = join(dir, name, "migration.sql");
    if (!existsSync(file) || done.has(name)) continue;
    const sql = readFileSync(file, "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        'INSERT INTO "_prisma_migrations"(id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1,$2,$3,now(),1)',
        [randomUUID(), createHash("sha256").update(sql).digest("hex"), name],
      );
      await client.query("COMMIT");
      console.log("Migração aplicada:", name);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
