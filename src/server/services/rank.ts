import type { Tx } from "../db";

export const STEP = 1024;

/** Posição entre dois vizinhos; null quando não sobra espaço entre eles. */
export function between(above: number | null, below: number | null): number | null {
  if (above === null && below === null) return STEP;
  if (above === null) return below! - STEP;
  if (below === null) return above + STEP;
  const mid = (above + below) / 2;
  return below - above > 1e-6 && mid > above && mid < below ? mid : null;
}

export async function lastRank(tx: Tx, projectId: string) {
  const { _max } = await tx.issue.aggregate({ where: { projectId }, _max: { rank: true } });
  return (_max.rank ?? 0) + STEP;
}

/** Calcula a posição a partir dos vizinhos informados e redistribui o projeto se faltar espaço. */
export async function rankFor(tx: Tx, projectId: string, issueId: string, aboveId?: string | null, belowId?: string | null) {
  await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${projectId} FOR UPDATE`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const find = (id?: string | null) => (id ? tx.issue.findFirst({ where: { id, projectId }, select: { rank: true } }) : null);
    let above = (await find(aboveId))?.rank ?? null;
    let below = (await find(belowId))?.rank ?? null;
    if (above !== null && below === null) {
      below = (await tx.issue.findFirst({ where: { projectId, id: { not: issueId }, rank: { gt: above } }, orderBy: { rank: "asc" } }))?.rank ?? null;
    } else if (below !== null && above === null) {
      above = (await tx.issue.findFirst({ where: { projectId, id: { not: issueId }, rank: { lt: below } }, orderBy: { rank: "desc" } }))?.rank ?? null;
    }
    const rank = between(above, below);
    if (rank !== null) return rank;
    await tx.$executeRaw`
      UPDATE "Issue" i SET rank = r.n * ${STEP}::float8
      FROM (SELECT id, row_number() OVER (ORDER BY rank, number) AS n FROM "Issue" WHERE "projectId" = ${projectId}) r
      WHERE i.id = r.id`;
  }
  return lastRank(tx, projectId);
}
