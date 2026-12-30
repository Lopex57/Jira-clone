import { addDays, fromDay, localDay, toDay } from "@/lib/dates";
import { db } from "./db";
import { runAutomations } from "./services/automations";
import { issueLink, notify } from "./services/notifications";

/** Avisos de prazo e atraso. A chave de deduplicação garante um aviso por tarefa e data. */
export async function runDueJobs() {
  const today = localDay();
  const issues = await db.issue.findMany({
    where: { deletedAt: null, dueDate: { lte: fromDay(addDays(today, 1)) }, status: { category: { not: "DONE" } }, project: { deletedAt: null, archivedAt: null } },
    include: { project: true },
  });
  for (const issue of issues) {
    const due = toDay(issue.dueDate)!;
    const late = due < today;
    const key = `${issue.project.key}-${issue.number}`;
    const dedupe = `${late ? "late" : "due"}:${issue.id}:${due}`;
    await db.$transaction((tx) =>
      notify(tx, [issue.assigneeId], {
        workspaceId: issue.project.workspaceId, projectId: issue.projectId, issueId: issue.id, dedupe,
        type: late ? "overdue" : "due", link: issueLink(issue.project.key, issue.number),
        title: late ? `${key} está atrasada: ${issue.title}` : `${key} vence ${due === today ? "hoje" : "amanhã"}: ${issue.title}`,
      }),
    );
    if (!late) continue;
    const marked = await db.activityLog.count({ where: { issueId: issue.id, action: "issue.overdue", toValue: due } });
    if (marked) continue;
    await db.activityLog.create({ data: { projectId: issue.projectId, issueId: issue.id, action: "issue.overdue", toValue: due } });
    await runAutomations([{ trigger: "ISSUE_OVERDUE", projectId: issue.projectId, issueId: issue.id, dedupe }]);
  }
}
