"use client";
import { Avatar } from "@/components/ui/kit";
import { formatDay, timeAgo } from "@/lib/dates";
import type { Activity } from "@/lib/types";

const FIELD: Record<string, string> = { title: "o título", description: "a descrição", type: "o tipo", priority: "a prioridade", status: "o status", assignee: "o responsável", sprint: "o sprint", epic: "a epic", version: "a versão", storyPoints: "os story points", startDate: "o início", dueDate: "o vencimento", labels: "as labels", components: "os componentes", dependency: "as dependências" };
const EVENT: Record<string, (a: Activity) => string> = {
  "issue.created": () => "criou a tarefa", "issue.deleted": (a) => `excluiu ${a.fromValue}`, "issue.overdue": (a) => `Prazo vencido em ${formatDay(a.toValue)}`,
  "comment.created": () => "comentou", "comment.deleted": () => "excluiu um comentário", "attachment.created": (a) => `anexou ${a.toValue}`, "attachment.deleted": (a) => `removeu o anexo ${a.fromValue}`,
  "sprint.created": (a) => `criou ${a.toValue}`, "sprint.deleted": (a) => `excluiu ${a.fromValue}`, "sprint.started": (a) => `iniciou ${a.toValue}`, "sprint.completed": (a) => `concluiu ${a.toValue}`,
  "project.created": () => "criou o projeto", "project.updated": () => "editou o projeto", "project.archived": () => "arquivou o projeto", "project.restored": () => "reativou o projeto", "project.columns": () => "alterou as colunas do quadro",
  "commit.linked": (a) => `registrou um commit de ${a.fromValue}: ${a.toValue}`,
  "automation.ran": (a) => `Automação: ${a.toValue}`,
};
const show = (a: Activity, v: string | null) => (v && a.field?.endsWith("Date") ? formatDay(v) : v ?? "vazio");

export function describe(a: Activity) {
  if (a.action !== "issue.updated") return EVENT[a.action]?.(a) ?? a.action;
  const what = `alterou ${FIELD[a.field ?? ""] ?? a.field}`;
  if (a.field === "description" || a.field === "dependency") return `${what}${a.toValue ? ` (${a.toValue})` : ""}`;
  return `${what} de ${show(a, a.fromValue)} para ${show(a, a.toValue)}`;
}

export function ActivityList({ items, onOpen }: { items: Activity[]; onOpen?: (key: string) => void }) {
  return (
    <ul className="space-y-4">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3">
          <Avatar person={a.actor ?? { name: "Eixo", avatarColor: "var(--edge)" }} size={32} />
          <div className="min-w-0">
            <p className="break-words"><strong className="font-semibold">{a.actor?.name ?? "Sistema"}</strong> {describe(a)}{a.issue && onOpen && <> em <button type="button" className="text-ion hover:underline" onClick={() => onOpen(a.issue!.key)}>{a.issue.key} {a.issue.title}</button></>}</p>
            <p className="text-[13px] text-soft">{timeAgo(a.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
