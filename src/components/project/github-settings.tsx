"use client";
import { Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Confirm, Field, IconButton, Skeleton } from "@/components/ui/kit";
import { useAction, useGithub } from "@/hooks/queries";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import type { GithubRepo, ProjectDetail } from "@/lib/types";

export function GithubSettings({ project }: { project: ProjectDetail }) {
  const { data: repos } = useGithub(project.key, true);
  const [repo, setRepo] = useState("");
  const [removing, setRemoving] = useState<GithubRepo | null>(null);
  const add = useAction(() => api("POST", `/projects/${project.key}/github`, { repo }), { success: "Repositório adicionado", onSuccess: () => setRepo("") });
  const remove = useAction((id: string) => api("DELETE", `/projects/${project.key}/github/${id}`), { success: "Repositório desligado", onSuccess: () => setRemoving(null) });
  return (
    <div className="max-w-2xl space-y-5">
      <p className="text-soft">Cada commit que citar uma tarefa, como <strong className="font-semibold text-ink">{project.key}-1</strong>, aparece dentro dela.</p>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (repo.trim()) add.mutate(); }}>
        <Field label="Repositório" className="flex-1">{(p) => <input {...p} className="field" placeholder="dono/nome ou endereço no GitHub" value={repo} onChange={(e) => setRepo(e.target.value)} />}</Field>
        <Button type="submit" variant="primary" disabled={!repo.trim()} loading={add.isPending}>Adicionar</Button>
      </form>
      {!repos ? <Skeleton className="h-40" /> : repos.map((r) => (
        <section key={r.id} aria-label={r.fullName} className="panel space-y-4 p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1"><h2 className="truncate">{r.fullName}</h2><p className="text-soft">{r.lastEventAt ? `Conectado. Último aviso ${timeAgo(r.lastEventAt)}. ${r.commits === 1 ? "1 commit ligado" : `${r.commits} commits ligados`} a tarefas.` : "Falta cadastrar o aviso no GitHub."}</p></div>
            <IconButton label={`Desligar ${r.fullName}`} icon={Trash2} onClick={() => setRemoving(r)} />
          </div>
          <details open={!r.lastEventAt} className="space-y-3">
            <summary className="cursor-pointer font-medium">Como cadastrar o aviso</summary>
            <ol className="list-decimal space-y-3 pl-5">
              <li>Abra a <a className="text-ion hover:underline" href={`https://github.com/${r.fullName}/settings/hooks/new`} target="_blank" rel="noreferrer">página de avisos do repositório</a> no GitHub.</li>
              <li>Em Payload URL, cole o endereço:<CopyBox label="Endereço" value={r.url} /></li>
              <li>Em Content type, escolha application/json.</li>
              <li>Em Secret, cole o segredo:<CopyBox label="Segredo" value={r.secret} secret /></li>
              <li>Deixe marcada a opção Just the push event e clique em Add webhook.</li>
            </ol>
          </details>
        </section>
      ))}
      <Confirm open={!!removing} title={`Desligar ${removing?.fullName ?? ""}`} text="Os commits deste repositório saem das tarefas. Apague também o aviso no GitHub." action="Desligar" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </div>
  );
}

function CopyBox({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  return (
    <span className="mt-1.5 flex gap-2">
      <input readOnly aria-label={label} type={secret ? "password" : "text"} autoComplete="off" className="field" value={value} onFocus={(e) => e.target.select()} />
      <Button icon={Copy} onClick={() => navigator.clipboard.writeText(value).then(() => toast.success(`${label} copiado`), () => toast.error("O navegador não permitiu copiar."))}>Copiar</Button>
    </span>
  );
}
