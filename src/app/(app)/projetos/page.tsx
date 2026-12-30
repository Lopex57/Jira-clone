"use client";
import { Star } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page";
import { ProjectForm, type ProjectValues } from "@/components/project/project-form";
import { Avatar, Button, Empty, IconButton, Modal, PageSkeleton } from "@/components/ui/kit";
import { ProjectIcon } from "@/components/ui/marks";
import { useAction, useMe, useProjects } from "@/hooks/queries";
import { api } from "@/lib/api";
import { PROJECT_TYPE_LABEL } from "@/lib/labels";

export default function Page() {
  const router = useRouter();
  const creating = useSearchParams().get("novo") === "1";
  const { data: me } = useMe();
  const { data: projects } = useProjects();
  const [archived, setArchived] = useState(false);
  const [text, setText] = useState("");
  const favorite = useAction((p: { key: string; favorite: boolean }) => api("PUT", `/projects/${p.key}/favorite`, { favorite: !p.favorite }));
  const create = useAction((v: ProjectValues) => api<{ key: string }>("POST", "/projects", v), { success: "Projeto criado", onSuccess: ({ key }) => router.push(`/p/${key}/${"quadro"}`) });
  if (!projects || !me) return <PageSkeleton />;
  const rows = projects.filter((p) => p.archived === archived && `${p.name} ${p.key}`.toLowerCase().includes(text.toLowerCase())).sort((a, b) => Number(b.favorite) - Number(a.favorite));
  const novo = me.canCreateProject && <Button variant="primary" onClick={() => router.push("/projetos?novo=1")}>Criar projeto</Button>;
  return (
    <>
      <PageHeader title="Projetos" actions={novo} />
      <div className="space-y-3 p-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-4"><input type="search" aria-label="Filtrar projetos" placeholder="Filtrar projetos" className="field h-8 w-56" value={text} onChange={(e) => setText(e.target.value)} /><label className="flex items-center gap-1.5"><input type="checkbox" className="accent-plum" checked={archived} onChange={(e) => setArchived(e.target.checked)} />Mostrar arquivados</label></div>
        {!rows.length ? <Empty title={archived ? "Nenhum projeto arquivado" : text ? "Nada com esse nome" : "Nenhum projeto ainda"} text={me.canCreateProject ? "Um projeto reúne tarefas, quadro e relatórios de uma equipe." : "Peça a um administrador para incluir você em um projeto."} /> : (
          <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left"><thead className="bg-wash"><tr><th className="w-10" /><th className="px-3 py-2 font-medium">Nome</th><th className="px-3 py-2 font-medium">Chave</th><th className="hidden px-3 py-2 font-medium md:table-cell">Tipo</th><th className="hidden px-3 py-2 font-medium md:table-cell">Responsável</th><th className="hidden px-3 py-2 font-medium sm:table-cell">Tarefas</th><th className="hidden px-3 py-2 font-medium lg:table-cell">Pessoas</th></tr></thead>
            <tbody className="divide-y">{rows.map((p) => <tr key={p.id} className="hover:bg-wash"><td className="pl-2"><IconButton label={p.favorite ? "Remover dos favoritos" : "Favoritar"} aria-pressed={p.favorite} onClick={() => favorite.mutate(p)}><Star size={16} fill={p.favorite ? "#D99A1C" : "none"} color={p.favorite ? "#D99A1C" : "#7b7386"} /></IconButton></td>
              <td className="px-3 py-2"><Link href={`/p/${p.key}/resumo`} className="flex items-center gap-2.5 font-medium hover:underline"><ProjectIcon {...p} size={28} />{p.name}</Link></td><td className="px-3 py-2 text-soft">{p.key}</td><td className="hidden px-3 py-2 md:table-cell">{PROJECT_TYPE_LABEL[p.type]}</td>
              <td className="hidden px-3 py-2 md:table-cell"><span className="flex items-center gap-2"><Avatar person={p.lead} size={22} />{p.lead?.name ?? "Ninguém"}</span></td><td className="hidden px-3 py-2 tabular-nums sm:table-cell">{p.issueCount}</td><td className="hidden px-3 py-2 tabular-nums lg:table-cell">{p.memberCount}</td></tr>)}</tbody></table></div>
        )}
      </div>
      <Modal title="Criar projeto" open={creating && me.canCreateProject} onClose={() => router.replace("/projetos")}><ProjectForm submit="Criar projeto" loading={create.isPending} onSubmit={(v) => create.mutate(v)} /></Modal>
    </>
  );
}
