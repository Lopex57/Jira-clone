"use client";
import clsx from "clsx";
import { ChevronDown, CircleHelp, FolderPlus, Keyboard, LogOut, Menu as MenuIcon, Plus, Settings, SlidersHorizontal, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Button } from "@/components/ui/kit";
import { Logo, ProjectIcon } from "@/components/ui/marks";
import { Menu } from "@/components/ui/menu";
import { useMe, useProjects } from "@/hooks/queries";
import { api } from "@/lib/api";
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
    <header className="flex h-13 shrink-0 items-center gap-1.5 border-b px-2 sm:gap-2 sm:px-3">
      <Button variant="ghost" icon={MenuIcon} aria-label="Abrir menu" className="shrink-0 lg:hidden" onClick={() => set({ drawer: !drawer })} />
      <Link href="/" className="flex items-center gap-2 px-1 text-lg font-bold tracking-tight" aria-label="Trama, visão geral"><Logo /><span className="hidden sm:inline">Trama</span></Link>
      <Menu align="start" trigger={<Button variant="ghost" className="max-w-52 max-md:hidden">{current ? <><ProjectIcon {...current} size={18} /><span className="truncate">{current.name}</span></> : "Projetos"}<ChevronDown size={14} /></Button>}
        items={[...(projects ?? []).filter((p) => !p.archived).slice(0, 12).map((p) => ({ label: `${p.name} (${p.key})`, onSelect: () => router.push(`/p/${p.key}/quadro`) })), "separator" as const, { label: "Ver todos os projetos", onSelect: () => router.push("/projetos") }, me?.canCreateProject && { label: "Criar projeto", icon: FolderPlus, onSelect: () => router.push("/projetos?novo=1") }]} />
      <Button variant="primary" icon={Plus} onClick={() => set({ createIssue: {} })} aria-label="Criar" className="shrink-0 max-sm:w-8 max-sm:px-0"><span className="hidden sm:inline">Criar</span></Button>
      <span className="hidden sm:inline"><Menu trigger={<Button variant="ghost" icon={CircleHelp} aria-label="Ajuda" />} items={[{ label: "Atalhos de teclado", icon: Keyboard, onSelect: () => set({ shortcuts: true }) }]} /></span>
      <span className="hidden sm:inline"><Menu trigger={<Button variant="ghost" icon={Settings} aria-label="Configurações" />} items={[{ label: "Perfil e segurança", icon: UserRound, onSelect: () => router.push("/perfil") }, { label: "Equipe e permissões", icon: Users, onSelect: () => router.push("/equipe") }, current && { label: "Configurações do projeto", icon: SlidersHorizontal, onSelect: () => router.push(`/p/${current.key}/configuracoes`) }]} /></span>
      <Menu trigger={<button type="button" aria-label="Sua conta" className="ml-1 rounded-full"><Avatar person={me} size={30} /></button>} header={me && <><p className="font-semibold">{me.name}</p><p className="text-xs text-soft">{me.email}</p></>}
        items={[{ label: "Perfil e segurança", icon: UserRound, onSelect: () => router.push("/perfil") }, ...(me && me.workspaces.length > 1 ? ["separator" as const, ...me.workspaces.map((w) => ({ label: w.id === me.workspaceId ? `${w.name} (atual)` : `Mudar para ${w.name}`, disabled: w.id === me.workspaceId, onSelect: () => void switchWorkspace(w.id) }))] : []), "separator", { label: "Sair", icon: LogOut, onSelect: () => void logout() }]} />
    </header>
  );
}
