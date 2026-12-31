"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CreateIssue } from "@/components/issue/create-issue";
import { IssueModal } from "@/components/issue/issue-modal";
import { Modal } from "@/components/ui/kit";
import { useRealtime } from "@/hooks/use-realtime";
import { useUi } from "@/store/ui";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

const SHORTCUTS: [string, string][] = [["c", "Criar tarefa"], ["/", "Buscar"], ["g depois i", "Visão geral"], ["g depois p", "Projetos"], ["g depois q", "Quadro do projeto atual"], ["g depois b", "Backlog do projeto atual"], ["[", "Recolher ou abrir a barra lateral"], ["?", "Ver os atalhos"], ["Espaço, setas, Espaço", "Mover o cartão em foco pelo teclado"]];

function useShortcuts() {
  const router = useRouter();
  const { key } = useParams<{ key?: string }>();
  const set = useUi((s) => s.set);
  useEffect(() => {
    let pending = 0;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=menu]")) return;
      if (Date.now() - pending < 1200) {
        pending = 0;
        const target = { i: "/", p: "/projetos", q: key && `/p/${key}/quadro`, b: key && `/p/${key}/backlog` }[e.key];
        if (target) return e.preventDefault(), router.push(target);
      }
      if (e.key === "g") pending = Date.now();
      else if (e.key === "c") e.preventDefault(), set({ createIssue: {} });
      else if (e.key === "/") e.preventDefault(), document.getElementById("busca-global")?.focus();
      else if (e.key === "[") set({ collapsed: !useUi.getState().collapsed });
      else if (e.key === "?") set({ shortcuts: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, key, set]);
}

export function AppShell({ children }: { children: ReactNode }) {
  useRealtime();
  useShortcuts();
  const { shortcuts, set, createIssue } = useUi();
  return (
    <div className="flex h-dvh flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-[90] focus:bg-card focus:p-2">Ir para o conteúdo</a>
      <Topbar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main id="conteudo" className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
      {createIssue && <CreateIssue />}
      <IssueModal />
      <Modal title="Atalhos de teclado" open={shortcuts} onClose={() => set({ shortcuts: false })} size="sm">
        <dl className="divide-y">{SHORTCUTS.map(([k, label]) => <div key={k} className="flex justify-between gap-4 py-2"><dt>{label}</dt><dd><kbd className="rounded-sm border bg-ground px-1.5 py-0.5 font-sans text-xs">{k}</kbd></dd></div>)}</dl>
      </Modal>
    </div>
  );
}
