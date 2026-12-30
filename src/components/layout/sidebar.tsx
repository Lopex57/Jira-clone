"use client";
import clsx from "clsx";
import { BarChart3, Blocks, CalendarDays, ChartNoAxesGantt, ClipboardList, Columns3, FolderKanban, House, IterationCw, ListTodo, PanelLeftClose, PanelLeftOpen, Settings, Tags, TextSearch, Users, X, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button, IconButton, Tip } from "@/components/ui/kit";
import { ProjectIcon } from "@/components/ui/marks";
import { useProject } from "@/hooks/queries";
import { PROJECT_TYPE_LABEL } from "@/lib/labels";
import { useUi } from "@/store/ui";

type Item = [slug: string, label: string, icon: LucideIcon, scrumOnly?: boolean];
const GENERAL: Item[] = [["/", "Visão geral", House], ["/projetos", "Projetos", FolderKanban], ["/busca", "Busca avançada", TextSearch], ["/equipe", "Equipe", Users]];
const PROJECT: Item[] = [
  ["resumo", "Resumo", ClipboardList], ["quadro", "Quadro", Columns3], ["backlog", "Backlog", ListTodo, true], ["sprints", "Sprints", IterationCw, true], ["lista", "Lista de tarefas", TextSearch],
  ["cronograma", "Cronograma", ChartNoAxesGantt], ["calendario", "Calendário", CalendarDays], ["relatorios", "Relatórios", BarChart3], ["componentes", "Componentes", Blocks], ["versoes", "Versões", Tags], ["automacoes", "Automações", Zap], ["configuracoes", "Configurações", Settings],
];

export function Sidebar() {
  const { collapsed, drawer, set } = useUi();
  const pathname = usePathname();
  const { key } = useParams<{ key?: string }>();
  const { data: project } = useProject(key);
  useEffect(() => set({ drawer: false }), [pathname, set]);
  const small = collapsed && !drawer;

  const link = ([slug, label, Icon]: Item, href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    const node = (
      <Link key={slug} href={href} aria-current={active ? "page" : undefined} aria-label={small ? label : undefined} className={clsx("flex h-8 items-center gap-2.5 rounded-md px-2", small && "justify-center", active ? "bg-plum-wash font-semibold text-plum-dark" : "text-[#40374a] hover:bg-panel")}>
        <Icon size={17} className="shrink-0" />{!small && <span className="truncate">{label}</span>}
      </Link>
    );
    return small ? <Tip key={slug} label={label} side="right">{node}</Tip> : node;
  };

  return (
    <>
      {drawer && <button aria-label="Fechar menu" className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => set({ drawer: false })} />}
      <nav aria-label="Principal" className={clsx("z-40 flex shrink-0 flex-col border-r bg-wash transition-[width]", drawer ? "fixed inset-y-0 left-0 w-64" : "hidden lg:flex", small ? "lg:w-14" : "lg:w-60")}>
        {drawer && <div className="flex justify-end p-2"><Button variant="ghost" icon={X} aria-label="Fechar menu" onClick={() => set({ drawer: false })} /></div>}
        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {GENERAL.map((i) => link(i, i[0]))}
          {project && (
            <div className="mt-3 space-y-0.5 border-t pt-3">
              <div className={clsx("mb-2 flex items-center gap-2.5 px-1", small && "justify-center")}>
                <ProjectIcon {...project} size={30} />
                {!small && <div className="min-w-0"><p className="truncate font-semibold">{project.name}</p><p className="text-xs text-soft">{PROJECT_TYPE_LABEL[project.type]}</p></div>}
              </div>
              {PROJECT.filter((i) => !i[3] || project.type === "SCRUM").map((i) => link(i, `/p/${project.key}/${i[0]}`))}
            </div>
          )}
        </div>
        <div className="hidden border-t p-2 lg:block"><IconButton side="right" label={collapsed ? "Abrir barra lateral" : "Recolher barra lateral"} icon={collapsed ? PanelLeftOpen : PanelLeftClose} onClick={() => set({ collapsed: !collapsed })} /></div>
      </nav>
    </>
  );
}
