"use client";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page";
import { Avatar, Button, Field, PageSkeleton } from "@/components/ui/kit";
import { useAction, useMe } from "@/hooks/queries";
import { api } from "@/lib/api";
import { PALETTE } from "@/lib/labels";
import type { Me } from "@/lib/types";


export default function Page() {
  const { data: me } = useMe();
  return me ? <Profile me={me} /> : <PageSkeleton />;
}

function Profile({ me }: { me: Me }) {
  const [v, setV] = useState({ name: me.name, jobTitle: me.jobTitle ?? "", avatarColor: me.avatarColor });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const { data: sessions } = useQuery({ queryKey: ["sessions"], queryFn: () => api<{ id: string; userAgent: string | null; createdAt: string; current: boolean }[]>("GET", "/me/sessions") });
  const save = useAction(() => api("PATCH", "/me", v), { success: "Perfil salvo" });
  const change = useAction(() => api("PATCH", "/me", pw), { success: "Senha alterada. As outras sessões foram encerradas.", onSuccess: () => setPw({ currentPassword: "", newPassword: "" }) });
  const end = useAction((id: string) => api("DELETE", `/me/sessions/${id}`), { success: "Sessão encerrada" });
  const device = (ua: string | null) => { if (!ua) return "Dispositivo desconhecido"; const find = (x: [string, string][]) => x.find(([k]) => ua.includes(k))?.[1]; return `${find([["Edg", "Edge"], ["Firefox", "Firefox"], ["Chrome", "Chrome"], ["Safari", "Safari"]]) ?? "Navegador"} em ${find([["Android", "Android"], ["iPhone", "iPhone"], ["Windows", "Windows"], ["Mac", "Mac"], ["Linux", "Linux"]]) ?? "outro sistema"}`; };
  return (
    <>
      <PageHeader title="Perfil e segurança" />
      <div className="max-w-xl space-y-8 p-4 sm:px-7">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="flex flex-wrap items-center gap-4"><Avatar person={v} size={56} /><div role="radiogroup" aria-label="Cor do avatar" className="flex flex-wrap gap-2.5">{[...new Set([me.avatarColor, ...PALETTE])].map((c) => <button key={c} type="button" role="radio" aria-checked={v.avatarColor === c} aria-label={`Cor ${c}`} style={{ background: c }} onClick={() => setV({ ...v, avatarColor: c })} className={clsx("size-8 rounded-full", v.avatarColor === c && "ring-2 ring-ink ring-offset-2 ring-offset-sheet")} />)}</div></div>
          <Field label="Nome">{(p) => <input {...p} required minLength={2} className="field" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
          <Field label="Cargo">{(p) => <input {...p} className="field" value={v.jobTitle} onChange={(e) => setV({ ...v, jobTitle: e.target.value })} />}</Field>
          <Button type="submit" variant="primary" loading={save.isPending}>Salvar perfil</Button>
        </form>
        <form className="space-y-4 border-t pt-6" onSubmit={(e) => { e.preventDefault(); change.mutate(); }}><h2>Alterar senha</h2>
          <Field label="Senha atual">{(p) => <input {...p} required type="password" autoComplete="current-password" className="field" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />}</Field>
          <Field label="Nova senha" hint="Pelo menos 8 caracteres.">{(p) => <input {...p} required minLength={8} type="password" autoComplete="new-password" className="field" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />}</Field>
          <Button type="submit" loading={change.isPending}>Alterar senha</Button></form>
        <section className="border-t pt-6"><h2 className="mb-2">Sessões abertas</h2><ul className="divide-y rounded-lg border">{sessions?.map((s) => <li key={s.id} className="flex items-center gap-3 px-4 py-2.5"><div className="flex-1"><p>{device(s.userAgent)}{s.current && " (esta)"}</p><p className="text-[13px] text-soft">Desde {new Date(s.createdAt).toLocaleString("pt-BR")}</p></div>{!s.current && <Button onClick={() => end.mutate(s.id)}>Encerrar</Button>}</li>)}</ul></section>
      </div>
    </>
  );
}
