"use client";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Board } from "@/components/board/board";
import { ProjectPage } from "@/components/layout/page";
import { CompleteSprint } from "@/components/planning/sprint-dialogs";
import { Button } from "@/components/ui/kit";
import { can } from "@/lib/permissions";

export default function Page() {
  const [completing, setCompleting] = useState(false);
  return (
    <ProjectPage title="Quadro" actions={(p) => {
      const sprint = p.sprints.find((s) => s.state === "ACTIVE");
      return <>
        {sprint && can(p.role, "sprint.manage") && <Button onClick={() => setCompleting(true)}>Concluir sprint</Button>}
        {can(p.role, "project.edit") && <Link href={`/p/${p.key}/configuracoes?aba=colunas`} className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 font-medium hover:bg-wash"><SlidersHorizontal size={16} />Colunas</Link>}
        {completing && sprint && <CompleteSprint project={p} sprint={sprint} onClose={() => setCompleting(false)} />}
      </>;
    }}>{(p) => <Board project={p} />}</ProjectPage>
  );
}
