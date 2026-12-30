import { randomUUID } from "node:crypto";
import type { Tx } from "../db";
import { emit } from "../events";

type Input = {
  workspaceId: string;
  type: string;
  title: string;
  link: string;
  projectId?: string;
  issueId?: string;
  /** Impede repetir o mesmo aviso (prazos, atrasos). */
  dedupe?: string;
};

export async function notify(tx: Tx, userIds: (string | null | undefined)[], input: Input, exceptUserId?: string) {
  const targets = [...new Set(userIds.filter((id): id is string => !!id && id !== exceptUserId))];
  if (!targets.length) return 0;
  const { workspaceId, dedupe, ...data } = input;
  const { count } = await tx.notification.createMany({
    data: targets.map((userId) => ({ ...data, userId, dedupeKey: dedupe ? `${dedupe}:${userId}` : randomUUID() })),
    skipDuplicates: true,
  });
  if (count) await emit(tx, { workspaceId, kind: "notification", userIds: targets });
  return count;
}

export const issueLink = (projectKey: string, number: number) => `/p/${projectKey}/resumo?tarefa=${projectKey}-${number}`;
