"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorState, PageSkeleton } from "@/components/ui/kit";
import { useProject } from "@/hooks/queries";
import type { ProjectDetail } from "@/lib/types";

export function PageHeader({ title, crumbs, actions, children }: { title: string; crumbs?: { label: string; href: string }[]; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="px-4 pt-5 sm:px-7 sm:pt-6">
      {crumbs && <nav aria-label="Localização" className="mb-1 flex flex-wrap gap-1.5 text-soft">{crumbs.map((c) => <span key={c.href} className="flex gap-1.5"><Link href={c.href} className="hover:text-ink hover:underline">{c.label}</Link><span aria-hidden>/</span></span>)}<span aria-current="page">{title}</span></nav>}
      <div className="flex flex-wrap items-center gap-2"><h1 className="mr-auto">{title}</h1>{actions}</div>
      {children}
    </div>
  );
}

/** Carrega o projeto do endereço e entrega à tela, com carregamento e erro tratados num só lugar. */
export function ProjectPage({ title, actions, children }: { title: string; actions?: (p: ProjectDetail) => ReactNode; children: (p: ProjectDetail) => ReactNode }) {
  const { key } = useParams<{ key: string }>();
  const { data: project, error } = useProject(key);
  if (error && !project) return <ErrorState error={error} />;
  if (!project) return <PageSkeleton />;
  return (
    <div className="flex min-h-full flex-col">
      <PageHeader title={title} crumbs={[{ label: "Projetos", href: "/projetos" }, { label: project.name, href: `/p/${project.key}/resumo` }]} actions={actions?.(project)} />
      {project.archived && <p className="mx-4 mt-4 rounded-full bg-ember px-5 py-2.5 sm:mx-7">Este projeto está arquivado e só pode ser consultado.</p>}
      <div className="flex min-h-0 flex-1 flex-col p-4 sm:px-7 sm:pb-7">{children(project)}</div>
    </div>
  );
}
