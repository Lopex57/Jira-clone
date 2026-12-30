import type { Tx } from "./db";

export type RealtimeEvent = {
  workspaceId: string;
  kind: "issue" | "sprint" | "project" | "notification";
  projectId?: string;
  issueId?: string;
  userIds?: string[];
};

export const CHANNEL = "trama_eventos";

/** NOTIFY dentro da transação: o aviso só sai se os dados forem gravados. */
export async function emit(tx: Tx, event: RealtimeEvent) {
  await tx.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify(event)})`;
}
