"use client";
import clsx from "clsx";
import { BarChart3, Blocks, CalendarDays, ChartNoAxesGantt, ClipboardList, Columns3, Contrast, FolderKanban, House, IterationCw, ListTodo, PanelLeftClose, PanelLeftOpen, Settings, Tags, TextSearch, Users, X, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button, IconButton, Tip } from "@/components/ui/kit";
import { Logo, Symbol } from "@/components/ui/logo";
import { ProjectIcon } from "@/components/ui/marks";
import { useProject } from "@/hooks/queries";
import { PROJECT_TYPE_LABEL } from "@/lib/labels";
import { useTheme } from "@/hooks/use-theme";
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
  const { dark, toggle } = useTheme();
  const small = collapsed && !drawer;
  const theme = dark ? "Usar tema claro" : "Usar tema escuro";

  const link = ([slug, label, Icon]: Item, href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    const node = (
      <Link key={slug} href={href} aria-current={active ? "page" : undefined} aria-label={small ? label : undefined} className={clsx("flex h-10 shrink-0 items-center gap-3 rounded-full px-4", small && "w-10 justify-center px-0!", active ? "bg-tint font-semibold text-ink" : "text-soft hover:bg-tint")}>
        <Icon size={19} strokeWidth={active ? 2.2 : 1.9} className={clsx("shrink-0", active && "text-ion")} />{!small && <span className="truncate">{label}</span>}
      </Link>
    );
    return small ? <Tip key={slug} label={label} side="right">{node}</Tip> : node;
  };

  return (
    <>
      {drawer && <button aria-label="Fechar menu" className="fixed inset-0 z-40 bg-[#06100f]/50 lg:hidden" onClick={() => set({ drawer: false })} />}
      <nav aria-label="Principal" className={clsx("z-40 flex shrink-0 flex-col bg-ground transition-[width]", drawer ? "fixed inset-y-2 left-2 w-72 rounded-3xl p-3" : "hidden lg:flex", small ? "lg:w-10" : "lg:w-56")}>
        <div className={clsx("flex h-12 shrink-0 items-center justify-between", small ? "justify-center" : "pl-4")}>
          <Link href="/" aria-label="Eixo, visão geral" className="rounded-full">{small ? <Symbol size={26} /> : <Logo height={20} className="mb-2" />}</Link>
          {drawer && <Button variant="ghost" icon={X} aria-label="Fechar menu" onClick={() => set({ drawer: false })} />}
        </div>
        <div className="-m-1 mt-2 flex flex-1 flex-col gap-1 overflow-y-auto p-1 [scrollbar-width:none]">
          {GENERAL.map((i) => link(i, i[0]))}
          {project && (
            <div className="mt-4 flex flex-col gap-1">
              <div className={clsx("mb-1 flex items-center gap-3 px-3", small && "justify-center px-0!")}>
                <ProjectIcon {...project} size={32} />
                {!small && <div className="min-w-0"><p className="truncate font-semibold">{project.name}</p><p className="text-[13px] text-soft">{PROJECT_TYPE_LABEL[project.type]}</p></div>}
              </div>
              {PROJECT.filter((i) => !i[3] || project.type === "SCRUM").map((i) => link(i, `/p/${project.key}/${i[0]}`))}
            </div>
          )}
        </div>
        <div className={clsx("flex gap-1 pt-2", small && "flex-col")}>
          {small ? <IconButton side="right" label={theme} icon={Contrast} onClick={toggle} /> : <button type="button" onClick={toggle} className="flex h-10 flex-1 items-center gap-3 rounded-full px-4 text-left text-soft hover:bg-tint"><Contrast size={19} strokeWidth={1.9} className="shrink-0" />{theme}</button>}
          <IconButton className="max-lg:hidden" side="right" label={collapsed ? "Abrir barra lateral" : "Recolher barra lateral"} icon={collapsed ? PanelLeftOpen : PanelLeftClose} onClick={() => set({ collapsed: !collapsed })} />
        </div>
      </nav>
    </>
  );
}
