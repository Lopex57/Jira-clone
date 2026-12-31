"use client";
import clsx from "clsx";
import { Bell, ChevronDown, CircleHelp, FolderPlus, Keyboard, LogOut, Menu as MenuIcon, Plus, Search, Settings, SlidersHorizontal, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";
import { Avatar, Button, IconButton } from "@/components/ui/kit";
import { Symbol } from "@/components/ui/logo";
import { ProjectIcon, TypeIcon } from "@/components/ui/marks";
import { Menu, Popover } from "@/components/ui/menu";
import { useAction, useMe, useNotices, useProjects } from "@/hooks/queries";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import type { IssueTypeName } from "@/lib/labels";
import { useUi } from "@/store/ui";

export function Topbar() {
  const router = useRouter();
  const client = useQueryClient();
  const { key } = useParams<{ key?: string }>();
  const { set, drawer } = useUi();
  const { data: me } = useMe();
  const { data: projects } = useProjects();
  const current = projects?.find((p) => p.key === key?.toUpperCase());
  const logout = async () => {
    await api("POST", "/auth/logout");
    client.clear();
    window.location.assign("/entrar");
  };
  const switchWorkspace = async (workspaceId: string) => {
    await api("POST", "/me/workspace", { workspaceId });
    window.location.assign("/");
  };
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 sm:gap-2">
      <Button variant="ghost" icon={MenuIcon} aria-label="Abrir menu" className="shrink-0 lg:hidden" onClick={() => set({ drawer: !drawer })} />
      <Link href="/" className="shrink-0 rounded-full p-1 lg:hidden" aria-label="Eixo, visão geral"><Symbol size={26} /></Link>
      <Menu align="start" trigger={<Button variant="ghost" className="max-w-60 px-3! max-md:hidden">{current ? <><ProjectIcon {...current} size={22} /><span className="truncate">{current.name}</span></> : "Projetos"}<ChevronDown size={14} /></Button>}
        items={[...(projects ?? []).filter((p) => !p.archived).slice(0, 12).map((p) => ({ label: `${p.name} (${p.key})`, onSelect: () => router.push(`/p/${p.key}/quadro`) })), "separator" as const, { label: "Ver todos os projetos", onSelect: () => router.push("/projetos") }, me?.canCreateProject && { label: "Criar projeto", icon: FolderPlus, onSelect: () => router.push("/projetos?novo=1") }]} />
      <QuickSearch />
      <Button variant="primary" icon={Plus} onClick={() => set({ createIssue: {} })} aria-label="Criar" className="shrink-0 max-sm:w-10 max-sm:px-0!"><span className="hidden sm:inline">Criar</span></Button>
      <Notices unread={me?.unread ?? 0} />
      <span className="hidden sm:inline"><Menu trigger={<Button variant="ghost" icon={CircleHelp} aria-label="Ajuda" />} items={[{ label: "Atalhos de teclado", icon: Keyboard, onSelect: () => set({ shortcuts: true }) }, { label: "Guia da busca avançada", icon: Search, onSelect: () => router.push("/busca?guia=1") }]} /></span>
      <span className="hidden sm:inline"><Menu trigger={<Button variant="ghost" icon={Settings} aria-label="Configurações" />} items={[{ label: "Perfil e segurança", icon: UserRound, onSelect: () => router.push("/perfil") }, { label: "Equipe e permissões", icon: Users, onSelect: () => router.push("/equipe") }, current && { label: "Configurações do projeto", icon: SlidersHorizontal, onSelect: () => router.push(`/p/${current.key}/configuracoes`) }]} /></span>
      <Menu trigger={<button type="button" aria-label="Sua conta" className="rounded-full p-0.5"><Avatar person={me} size={36} /></button>} header={me && <><p className="font-semibold">{me.name}</p><p className="text-[13px] text-soft">{me.email}</p></>}
        items={[{ label: "Perfil e segurança", icon: UserRound, onSelect: () => router.push("/perfil") }, ...(me && me.workspaces.length > 1 ? ["separator" as const, ...me.workspaces.map((w) => ({ label: w.id === me.workspaceId ? `${w.name} (atual)` : `Mudar para ${w.name}`, disabled: w.id === me.workspaceId, onSelect: () => void switchWorkspace(w.id) }))] : []), "separator", { label: "Sair", icon: LogOut, onSelect: () => void logout() }]} />
    </header>
  );
}

function QuickSearch() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const q = useDeferredValue(text.trim());
  const { data, isFetching } = useQuery({ queryKey: ["search", "quick", q], enabled: q.length > 1, refetchInterval: false, queryFn: () => api<{ issues: { key: string; projectKey: string; title: string; type: IssueTypeName; status: string }[]; projects: { key: string; name: string; icon: string; color: string }[] }>("GET", `/search/quick?q=${encodeURIComponent(q)}`) });
  const results = [
    ...(data?.issues.map((i) => ({ href: `/p/${i.projectKey}/resumo?tarefa=${i.key}`, id: i.key, node: <><TypeIcon type={i.type} /><span className="shrink-0 text-soft">{i.key}</span><span className="truncate">{i.title}</span></> })) ?? []),
    ...(data?.projects.map((p) => ({ href: `/p/${p.key}/resumo`, id: p.key, node: <><ProjectIcon {...p} size={18} /><span className="truncate">{p.name}</span></> })) ?? []),
    { href: `/busca?q=${encodeURIComponent(`text ~ "${q.replace(/["\\]/g, "\\$&")}"`)}`, id: "tudo", node: <><Search size={16} />Ver todos os resultados</> },
  ];
  const go = (href: string) => {
    setOpen(false);
    setText("");
    router.push(href);
  };
  return (
    <div ref={box} className="relative ml-auto w-full max-w-md min-w-0" onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}>
      <Search size={16} className="pointer-events-none absolute top-3 left-4 text-soft" />
      <input id="busca-global" type="search" role="combobox" aria-expanded={open && q.length > 1} aria-controls="resultados-busca" aria-label="Buscar tarefas e projetos" placeholder="Buscar" className="field pl-10.5" value={text}
        onChange={(e) => (setText(e.target.value), setOpen(true), setCursor(0))} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") e.preventDefault(), setCursor((c) => Math.min(c + 1, results.length - 1));
          if (e.key === "ArrowUp") e.preventDefault(), setCursor((c) => Math.max(c - 1, 0));
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter" && q.length > 1) go(results[cursor].href);
        }} />
      {open && q.length > 1 && (
        <ul id="resultados-busca" role="listbox" className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border bg-card p-2 shadow-xl max-sm:fixed max-sm:inset-x-2 max-sm:top-14">
          {data && !data.issues.length && !data.projects.length && !isFetching && <li className="px-3 py-2.5 text-soft">Nada encontrado para “{q}”.</li>}
          {results.map((r, i) => <li key={r.id} role="option" aria-selected={i === cursor}><button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.href)} className={clsx("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left", i === cursor ? "bg-tint" : "hover:bg-tint")}>{r.node}</button></li>)}
        </ul>
      )}
    </div>
  );
}

function Notices({ unread }: { unread: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data } = useNotices();
  const read = useAction((id?: string) => api("POST", "/notifications/read", { id }));
  return (
    <Popover open={open} onOpenChange={setOpen} align="end" className="flex max-h-[70vh] w-[min(420px,calc(100vw-16px))] flex-col overflow-hidden"
      trigger={<button type="button" aria-label={`Notificações, ${unread} não lidas`} className="relative grid size-10 shrink-0 place-items-center rounded-full hover:bg-tint"><Bell size={19} />{unread > 0 && <span className="absolute top-0 right-0 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-alert px-1 text-[11px] font-bold text-on-ion">{unread > 99 ? "99+" : unread}</span>}</button>}>
      <div className="flex items-center justify-between px-5 pt-4 pb-2"><h2>Notificações</h2><button type="button" disabled={!unread} className="rounded-full font-medium text-ion disabled:text-soft" onClick={() => read.mutate(undefined)}>Marcar todas como lidas</button></div>
      <ul className="space-y-1 overflow-y-auto p-2 pt-0">
        {data?.length === 0 && <li className="p-6 text-center text-soft">Avisos de atribuições, menções e prazos aparecem aqui.</li>}
        {data?.map((n) => (
          <li key={n.id} className="flex items-start rounded-lg hover:bg-tint">
            <button type="button" className="min-w-0 flex-1 rounded-lg px-3 py-2 text-left" onClick={() => { if (!n.readAt) read.mutate(n.id); setOpen(false); router.push(n.link); }}>
              <p className={clsx(!n.readAt && "font-semibold")}>{n.title}</p><p className="text-[13px] text-soft">{timeAgo(n.createdAt)}</p>
            </button>
            {!n.readAt && <IconButton label="Marcar como lida" className="mt-1.5 mr-1" onClick={() => read.mutate(n.id)}><span className="size-2 rounded-full bg-ion" /></IconButton>}
          </li>
        ))}
      </ul>
    </Popover>
  );
}
