"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DueBadge } from "@/components/board/card";
import { PageHeader } from "@/components/layout/page";
import { Avatar, Button, Empty, Field, Skeleton } from "@/components/ui/kit";
import { PriorityIcon, StatusChip, TypeIcon } from "@/components/ui/marks";
import { usePeople, useProject, useProjects } from "@/hooks/queries";
import { useIssueParam } from "@/hooks/use-issue-param";
import { api } from "@/lib/api";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/labels";
import { QUERY_FIELDS } from "@/lib/query-language";
import type { SearchResult } from "@/lib/types";

const EMPTY = { text: "", project: "", status: "", priority: "", assignee: "", sprint: "", from: "", to: "" };
const q = (s: string) => `"${s.replace(/["\\]/g, "\\$&")}"`;
const build = (f: typeof EMPTY) => {
  const text = f.text.trim();
  return [text && (/^[a-z][a-z0-9]*-\d+$/i.test(text) ? `(key = ${q(text)} OR text ~ ${q(text)})` : `text ~ ${q(text)}`), f.project && `project = ${q(f.project)}`, f.status && `status = ${q(f.status)}`, f.priority && `priority = ${f.priority}`, f.assignee && (f.assignee === "-" ? "assignee IS EMPTY" : `assignee = ${q(f.assignee)}`), f.sprint && `sprint = ${q(f.sprint)}`, f.from && `created >= ${f.from}`, f.to && `created <= ${f.to}`].filter(Boolean).join(" AND ");
};
const EXAMPLES = ['project = "DEV" AND status = "In Progress"', "assignee = currentUser() AND due <= 7d ORDER BY due", "priority >= High AND resolved IS EMPTY", 'type IN (Bug, Story) AND label NOT IN ("interno")', "sprint = openSprints() AND points IS EMPTY"];

export default function Page() {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const page = Number(params.get("pagina") ?? 0);
  const [draft, setDraft] = useState(query);
  const [advanced, setAdvanced] = useState(!!query);
  const [f, setF] = useState(EMPTY);
  const { open } = useIssueParam();
  const { data: projects } = useProjects();
  const { data: people } = usePeople();
  const { data: project } = useProject(f.project || undefined);
  useEffect(() => { setDraft(query); if (query) setAdvanced((a) => a || query !== build(f)); }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, isFetching } = useQuery({ queryKey: ["search", query, page], retry: false, placeholderData: (old) => old, queryFn: () => api<SearchResult>("GET", `/search?q=${encodeURIComponent(query)}&page=${page}`) });
  const go = (text: string, p = 0) => router.replace(`/busca?q=${encodeURIComponent(text)}${p ? `&pagina=${p}` : ""}`, { scroll: false });
  const change = (patch: Partial<typeof EMPTY>) => { const next = { ...f, ...patch }; if (patch.project !== undefined) next.status = next.sprint = ""; setF(next); go(build(next)); };
  const select = (name: keyof typeof EMPTY, label: string, options: [string, string][], disabled?: boolean) => <Field label={label}>{(p) => <select {...p} disabled={disabled} className="field" value={f[name]} onChange={(e) => change({ [name]: e.target.value })}><option value="">{disabled ? "Escolha um projeto" : "Todos"}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field>;
  return (
    <>
      <PageHeader title="Busca avançada" actions={<Button onClick={() => { setAdvanced(!advanced); setDraft(query || build(f)); }}>{advanced ? "Usar filtros" : "Escrever consulta"}</Button>} />
      <div className="space-y-4 p-4 sm:px-7">
        {advanced ? <form onSubmit={(e) => { e.preventDefault(); go(draft); }} className="space-y-2"><div className="flex gap-2"><input aria-label="Consulta" spellCheck={false} aria-invalid={!!error} className="field" placeholder={EXAMPLES[0]} value={draft} onChange={(e) => setDraft(e.target.value)} /><Button type="submit" variant="primary" loading={isFetching}>Buscar</Button></div>
          <details open={params.get("guia") === "1"}><summary className="w-fit font-medium text-ion">Como escrever uma consulta</summary><div className="mt-2 max-w-3xl space-y-2 rounded-2xl bg-ground p-5"><p>Combine campo, operador e valor com AND, OR, NOT e parênteses. Termine com ORDER BY para ordenar.</p><p><strong>Campos:</strong> {QUERY_FIELDS.join(", ")}.</p><p><strong>Operadores:</strong> = != ~ !~ &gt; &gt;= &lt; &lt;= IN, NOT IN, IS EMPTY, IS NOT EMPTY.</p><p><strong>Valores especiais:</strong> currentUser(), openSprints(), today(), -7d, 2w.</p><ul className="space-y-1">{EXAMPLES.map((x) => <li key={x}><button type="button" className="text-left text-ion hover:underline" onClick={() => { setDraft(x); go(x); }}>{x}</button></li>)}</ul></div></details></form>
          : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Título, ID ou descrição">{(p) => <input {...p} type="search" className="field" value={f.text} onChange={(e) => change({ text: e.target.value })} />}</Field>
            {select("project", "Projeto", projects?.map((p) => [p.key, p.name]) ?? [])}{select("status", "Status", project?.statuses.map((s) => [s.name, s.name]) ?? [], !f.project)}{select("sprint", "Sprint", project?.sprints.map((s) => [s.name, s.name]) ?? [], !f.project)}
            {select("priority", "Prioridade", PRIORITIES.map((p) => [p, PRIORITY_LABEL[p]]))}{select("assignee", "Responsável", [["-", "Sem responsável"], ...(people?.map((p): [string, string] => [p.email, p.name]) ?? [])])}
            <Field label="Criada a partir de">{(p) => <input {...p} type="date" className="field" value={f.from} onChange={(e) => change({ from: e.target.value })} />}</Field><Field label="Criada até">{(p) => <input {...p} type="date" className="field" value={f.to} onChange={(e) => change({ to: e.target.value })} />}</Field></div>}
        {error ? <p role="alert" className="rounded-xl bg-ember px-4 py-3 font-medium text-alert">{error.message}</p> : !data ? <Skeleton className="h-80" /> : !data.issues.length ? <Empty title="Nenhuma tarefa encontrada" text="Amplie o período ou retire algum filtro." /> : <>
          <p className="text-soft" role="status">{data.total} {data.total === 1 ? "tarefa" : "tarefas"}</p>
          <ul className="rows">{data.issues.map((i) => <li key={i.id} data-result={i.key} className="flex items-center min-h-12 gap-2.5 px-3.5 py-1.5 hover:ring-2 hover:ring-edge"><TypeIcon type={i.type} /><button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => open(i.key)}><span className="mr-2 text-soft">{i.key}</span>{i.title}</button><span className="hidden text-soft lg:inline">{i.sprintName}</span><span className="hidden md:inline"><DueBadge issue={i} done={i.status.category === "DONE"} /></span><span className="w-9 shrink-0 sm:w-30"><StatusChip {...i.status} /></span><PriorityIcon priority={i.priority} /><Avatar person={i.assignee} size={28} /></li>)}</ul>
          {data.pages > 1 && <div className="flex items-center gap-3"><Button disabled={!page} onClick={() => go(query, page - 1)}>Anterior</Button><span>Página {page + 1} de {data.pages}</span><Button disabled={page + 1 >= data.pages} onClick={() => go(query, page + 1)}>Próxima</Button></div>}</>}
      </div>
    </>
  );
}
