export const ISSUE_TYPES = ["EPIC", "STORY", "TASK", "BUG", "SUBTASK"] as const;
export const PRIORITIES = ["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"] as const;
export const CATEGORIES = ["TODO", "DOING", "DONE"] as const;
export type IssueTypeName = (typeof ISSUE_TYPES)[number];
export type PriorityName = (typeof PRIORITIES)[number];
export type CategoryName = (typeof CATEGORIES)[number];

export const TYPE_LABEL: Record<IssueTypeName, string> = { EPIC: "Epic", STORY: "Story", TASK: "Task", BUG: "Bug", SUBTASK: "Subtask" };
export const PRIORITY_LABEL: Record<PriorityName, string> = { HIGHEST: "Highest", HIGH: "High", MEDIUM: "Medium", LOW: "Low", LOWEST: "Lowest" };
export const CATEGORY_LABEL: Record<CategoryName, string> = { TODO: "A fazer", DOING: "Em andamento", DONE: "Concluído" };
export const CATEGORY_COLOR: Record<CategoryName, string> = { TODO: "var(--todo)", DOING: "var(--doing)", DONE: "var(--done)" };
/** Cores de pessoas e projetos: todas leem bem com texto branco. */
export const PALETTE = ["#006F6C", "#2B5C8A", "#5B4FA3", "#8A3F73", "#A83800", "#7A5A00", "#3B6E32", "#4A5C61"];
export const PROJECT_TYPE_LABEL = { SCRUM: "Scrum", KANBAN: "Kanban", TASKS: "Gerenciamento de tarefas" } as const;
export const SPRINT_STATE_LABEL = { PLANNED: "Planejado", ACTIVE: "Ativo", COMPLETED: "Concluído" } as const;

export const TRIGGERS = {
  ISSUE_CREATED: "Tarefa criada",
  STATUS_CHANGED: "Status alterado",
  ISSUE_DONE: "Tarefa concluída",
  PRIORITY_CHANGED: "Prioridade alterada",
  ASSIGNEE_CHANGED: "Responsável alterado",
  ISSUE_OVERDUE: "Tarefa atrasada",
  SPRINT_STARTED: "Sprint iniciado",
  SPRINT_COMPLETED: "Sprint concluído",
} as const;
export type TriggerName = keyof typeof TRIGGERS;

export const ACTIONS = {
  NOTIFY_ASSIGNEE: "Notificar o responsável",
  NOTIFY_REPORTER: "Notificar quem criou",
  NOTIFY_LEAD: "Notificar o responsável pelo projeto",
  SET_PRIORITY: "Mudar a prioridade para",
  ADD_LABEL: "Adicionar a label",
  LOG_EVENT: "Registrar no histórico",
} as const;
export type ActionName = keyof typeof ACTIONS;

/** Forma da situação. REVIEW é a última de duas ou mais colunas em andamento: falta só a confirmação. */
export type Shape = CategoryName | "REVIEW";
type StatusLike = { id: string; category: CategoryName };
export function shapesOf(statuses: StatusLike[]) {
  const doing = statuses.filter((s) => s.category === "DOING");
  return new Map<string, Shape>(statuses.map((s) => [s.id, doing.length > 1 && s === doing.at(-1) ? "REVIEW" : s.category]));
}
