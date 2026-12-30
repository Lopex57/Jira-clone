"use client";
import Link from "next/link";
import { useState } from "react";
import { ProjectPage } from "@/components/layout/page";
import { CompleteSprint, SprintForm } from "@/components/planning/sprint-dialogs";
import { Button, Empty } from "@/components/ui/kit";
import { Weave } from "@/components/ui/marks";
import { useAction, useIssues } from "@/hooks/queries";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { SPRINT_STATE_LABEL } from "@/lib/labels";
import { can } from "@/lib/permissions";
import type { ProjectDetail, Sprint } from "@/lib/types";

export default function Page() {
  const create = useAction((key: string) => api("POST", `/projects/${key}/sprints`, {}), { success: "Sprint criado" });
  return <ProjectPage title="Sprints" actions={(p) => can(p.role, "sprint.manage") && !p.archived && <Button variant="primary" loading={create.isPending} onClick={() => create.mutate(p.key)}>Criar sprint</Button>}>{(p) => <Sprints project={p} />}</ProjectPage>;
}

function Sprints({ project }: { project: ProjectDetail }) {
  const { data: issues } = useIssues(project.key);
  const [dialog, setDialog] = useState<{ kind: "edit" | "start" | "complete"; sprint: Sprint } | null>(null);
  const completed = project.sprints.filter((s) => s.state === "COMPLETED").slice(-3);
  const velocity = completed.length ? Math.round(completed.reduce((t, s) => t + (s.completedPoints ?? 0), 0) / completed.length) : null;
  const category = new Map(project.statuses.map((s) => [s.id, s.category]));
  const manage = can(project.role, "sprint.manage") && !project.archived;
  if (!project.sprints.length) return <Empty title="Nenhum sprint ainda" text="Crie o primeiro sprint e escolha as tarefas no backlog." />;
  return (
    <div className="space-y-6">
      <p className="text-soft">{velocity === null ? "A velocidade da equipe aparece depois do primeiro sprint concluído." : <>Velocidade da equipe: <strong className="font-semibold text-ink">{velocity} pontos por sprint</strong>, média dos últimos {completed.length}.</>}</p>
      {(["ACTIVE", "PLANNED", "COMPLETED"] as const).map((state) => {
        const list = project.sprints.filter((s) => s.state === state);
        if (state === "COMPLETED") list.reverse();
        return list.length > 0 && (
          <section key={state}><h2 className="mb-2">{{ ACTIVE: "Em andamento", PLANNED: "Planejados", COMPLETED: "Histórico" }[state]}</h2>
            <ul className="divide-y rounded-lg border">{list.map((s) => {
              const inside = issues?.filter((i) => i.sprintId === s.id && i.type !== "SUBTASK") ?? [];
              const doneIssues = inside.filter((i) => category.get(i.statusId) === "DONE");
              const sum = (x: typeof inside) => x.reduce((t, i) => t + (i.storyPoints ?? 0), 0);
              const planned = s.committedPoints ?? sum(inside);
              return (
                <li key={s.id} className="grid gap-x-6 gap-y-2 p-4 md:grid-cols-[1fr_260px_auto] md:items-center">
                  <div className="min-w-0"><p className="font-semibold">{s.name}</p><p className="text-soft">{SPRINT_STATE_LABEL[s.state]}{s.startDate && `, ${formatDay(s.startDate)} a ${formatDay(s.endDate)}`}</p>{s.goal && <p className="mt-1">{s.goal}</p>}</div>
                  <div className="space-y-1"><Weave threads={inside.map((i) => category.get(i.statusId)!)} height={10} /><p className="text-xs text-soft">{s.completedPoints ?? sum(doneIssues)} de {planned} pontos, {doneIssues.length} finalizadas e {inside.length - doneIssues.length} pendentes</p></div>
                  <div className="flex gap-2">
                    {s.state !== "PLANNED" && <Link href={`/p/${project.key}/relatorios?sprint=${s.id}`} className="inline-flex h-8 items-center rounded-md border px-3 font-medium hover:bg-wash">Relatório</Link>}
                    {manage && s.state !== "COMPLETED" && <Button onClick={() => setDialog({ kind: "edit", sprint: s })}>Editar</Button>}
                    {manage && s.state === "PLANNED" && <Button disabled={!inside.length || project.sprints.some((x) => x.state === "ACTIVE")} onClick={() => setDialog({ kind: "start", sprint: s })}>Iniciar</Button>}
                    {manage && s.state === "ACTIVE" && <Button onClick={() => setDialog({ kind: "complete", sprint: s })}>Concluir</Button>}
                  </div>
                </li>
              );
            })}</ul></section>
        );
      })}
      {dialog?.kind === "complete" ? <CompleteSprint project={project} sprint={dialog.sprint} onClose={() => setDialog(null)} /> : dialog && <SprintForm sprint={dialog.sprint} start={dialog.kind === "start"} onClose={() => setDialog(null)} />}
    </div>
  );
}
