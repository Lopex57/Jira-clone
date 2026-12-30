import { z } from "zod";
import { ACTIONS, PRIORITIES, TRIGGERS, type ActionName, type TriggerName } from "@/lib/labels";
import { db, type Tx } from "../db";
import { emit } from "../events";
import { issueLink, notify } from "./notifications";

export const automationSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a regra.").max(120),
  trigger: z.enum(Object.keys(TRIGGERS) as [TriggerName, ...TriggerName[]]),
  conditions: z.array(z.object({ field: z.enum(["priority", "type", "status", "assignee"]), op: z.enum(["eq", "neq"]), value: z.string().max(60) })).max(10),
  actions: z.array(z.object({ type: z.enum(Object.keys(ACTIONS) as [ActionName, ...ActionName[]]), value: z.string().max(200).optional() })).min(1, "Inclua pelo menos uma ação.").max(10),
  enabled: z.boolean(),
}).superRefine((a, ctx) => {
  for (const action of a.actions) {
    if (action.type === "SET_PRIORITY" && !(PRIORITIES as readonly string[]).includes(action.value ?? "")) ctx.addIssue({ code: "custom", message: "Escolha a prioridade da ação." });
    if (action.type === "ADD_LABEL" && !/^\S{1,40}$/.test(action.value ?? "")) ctx.addIssue({ code: "custom", message: "Informe uma label sem espaços." });
    if (a.trigger.startsWith("SPRINT") && !["NOTIFY_LEAD", "LOG_EVENT"].includes(action.type)) ctx.addIssue({ code: "custom", message: `"${ACTIONS[action.type]}" precisa de um gatilho de tarefa.` });
  }
  if (a.trigger.startsWith("SPRINT") && a.conditions.length) ctx.addIssue({ code: "custom", message: "Gatilhos de sprint não aceitam condições de tarefa." });
});
type Rule = z.infer<typeof automationSchema>;

export type AutomationEvent = { trigger: TriggerName; projectId: string; issueId?: string; sprintName?: string; dedupe?: string };

const loadIssue = (tx: Tx, id: string) => tx.issue.findUniqueOrThrow({ where: { id }, include: { status: true } });
type LoadedIssue = Awaited<ReturnType<typeof loadIssue>>;

export function matches(conditions: Rule["conditions"], issue: { priority: string; type: string; statusId: string; assigneeId: string | null }) {
  return conditions.every((c) => {
    const actual = { priority: issue.priority, type: issue.type, status: issue.statusId, assignee: issue.assigneeId ?? "" }[c.field];
    return (actual === c.value) === (c.op === "eq");
  });
}

/**
 * Executa as regras do projeto depois que a alteração original foi gravada.
 * Ações de regras não disparam outras regras, o que evita ciclos.
 */
export async function runAutomations(events: AutomationEvent[]) {
  for (const event of events) {
    const rules = await db.automation.findMany({ where: { projectId: event.projectId, trigger: event.trigger, enabled: true }, include: { project: true } });
    for (const rule of rules) {
      let issueKey: string | undefined;
      try {
        const message = await db.$transaction(async (tx) => {
          const issue = event.issueId ? await loadIssue(tx, event.issueId) : null;
          if (issue) issueKey = `${rule.project.key}-${issue.number}`;
          if (issue && !matches(rule.conditions as Rule["conditions"], issue)) return null;
          const done: string[] = [];
          for (const action of rule.actions as Rule["actions"]) done.push(await perform(tx, rule, action, event, issue));
          await emit(tx, { workspaceId: rule.project.workspaceId, kind: "issue", projectId: event.projectId, issueId: event.issueId });
          return done.join("; ");
        });
        if (message) await db.automationExecution.create({ data: { automationId: rule.id, issueKey, success: true, message } });
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : "Falha desconhecida";
        await db.automationExecution.create({ data: { automationId: rule.id, issueKey, success: false, message } });
      }
    }
  }
}

async function perform(
  tx: Tx,
  rule: { id: string; name: string; project: { id: string; key: string; workspaceId: string; leadId: string | null } },
  action: Rule["actions"][number],
  event: AutomationEvent,
  issue: LoadedIssue | null,
) {
  const { project } = rule;
  const subject = issue ? `${project.key}-${issue.number} ${issue.title}` : event.sprintName ?? project.key;
  const target = { NOTIFY_ASSIGNEE: issue?.assigneeId, NOTIFY_REPORTER: issue?.reporterId, NOTIFY_LEAD: project.leadId }[action.type as string];
  if (action.type.startsWith("NOTIFY")) {
    if (!target) return "Sem destinatário para notificar";
    await notify(tx, [target], {
      workspaceId: project.workspaceId, projectId: project.id, issueId: issue?.id, type: "automation",
      title: `${rule.name}: ${subject}`, link: issue ? issueLink(project.key, issue.number) : `/p/${project.key}/sprints`,
      dedupe: event.dedupe && `${rule.id}:${event.dedupe}`,
    });
    return ACTIONS[action.type];
  }
  if (action.type === "LOG_EVENT") {
    await tx.activityLog.create({ data: { projectId: project.id, issueId: issue?.id, action: "automation.ran", toValue: `${rule.name}: ${subject}` } });
  }
  if (action.type === "SET_PRIORITY" && issue && issue.priority !== action.value) {
    await tx.issue.update({ where: { id: issue.id }, data: { priority: action.value as Rule["conditions"][0]["value"] as "HIGH" } });
    await tx.activityLog.create({ data: { projectId: project.id, issueId: issue.id, action: "issue.updated", field: "priority", fromValue: issue.priority, toValue: action.value } });
  }
  if (action.type === "ADD_LABEL" && issue) {
    const key = { workspaceId: project.workspaceId, name: action.value! };
    const label = await tx.label.upsert({ where: { workspaceId_name: key }, create: key, update: {} });
    await tx.issueLabel.createMany({ data: [{ issueId: issue.id, labelId: label.id }], skipDuplicates: true });
  }
  return `${ACTIONS[action.type]}${action.value ? ` ${action.value}` : ""}`;
}
