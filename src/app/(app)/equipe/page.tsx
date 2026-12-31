"use client";
import { Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page";
import { Avatar, Button, Confirm, Field, IconButton, Modal, PageSkeleton } from "@/components/ui/kit";
import { useAction, useMe, usePeople } from "@/hooks/queries";
import { api } from "@/lib/api";
import { ROLE_LABEL, type RoleName } from "@/lib/permissions";

const ROLES = Object.entries(ROLE_LABEL) as [RoleName, string][];
const ABOUT: Record<RoleName, string> = { ADMIN: "Tudo, inclusive pessoas e exclusão de projetos.", MANAGER: "Cria projetos e gerencia sprints e configurações dos seus.", MEMBER: "Cria, edita e comenta tarefas.", VIEWER: "Só consulta." };

export default function Page() {
  const { data: me } = useMe();
  const { data: people } = usePeople();
  const [invite, setInvite] = useState<{ email: string; role: RoleName; link?: string } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const role = useAction((v: { id: string; role: RoleName }) => api("PATCH", `/people/${v.id}`, { role: v.role }), { success: "Perfil salvo" });
  const remove = useAction((id: string) => api("DELETE", `/people/${id}`), { success: "Pessoa removida", onSuccess: () => setRemoving(null) });
  const send = useAction((v: { email: string; role: RoleName }) => api<{ link: string }>("POST", "/people/invites", v), { onSuccess: ({ link }, v) => setInvite({ ...v, link }) });
  if (!people || !me) return <PageSkeleton />;
  const admin = me.canAdminUsers;
  return (
    <>
      <PageHeader title="Equipe" actions={admin && <Button variant="primary" onClick={() => setInvite({ email: "", role: "MEMBER" })}>Convidar pessoa</Button>} />
      <div className="max-w-4xl space-y-6 p-4 sm:px-7">
        <ul className="divide-y rounded-lg border">{people.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5"><Avatar person={p} size={32} /><div className="min-w-40 flex-1"><p className="font-medium">{p.name}{p.id === me.id && " (você)"}</p><p className="text-[13px] text-soft">{p.email}{p.jobTitle && `, ${p.jobTitle}`}</p></div>{admin ? <><select aria-label={`Perfil de ${p.name}`} className="field w-auto" value={p.role} onChange={(e) => role.mutate({ id: p.id, role: e.target.value as RoleName })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><IconButton label={`Remover ${p.name}`} icon={Trash2} disabled={p.id === me.id} onClick={() => setRemoving(p)} /></> : <span className="text-soft">{ROLE_LABEL[p.role]}</span>}</li>)}</ul>
        <section><h2 className="mb-2">O que cada perfil pode fazer</h2><dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[170px_1fr]">{ROLES.map(([r, l]) => <div key={r} className="contents"><dt className="font-medium">{l}</dt><dd className="text-soft">{ABOUT[r]}</dd></div>)}</dl></section>
      </div>
      <Modal open={!!invite} title="Convidar pessoa" size="sm" onClose={() => setInvite(null)} footer={invite?.link ? <Button variant="primary" onClick={() => setInvite(null)}>Concluir</Button> : <><Button onClick={() => setInvite(null)}>Cancelar</Button><Button type="submit" form="convite" variant="primary" loading={send.isPending}>Criar convite</Button></>}>
        {invite?.link ? <div className="space-y-3"><p>Convite criado para {invite.email}. O link vale sete dias e só pode ser usado uma vez.</p><div className="flex gap-2"><input readOnly aria-label="Link do convite" className="field" value={invite.link} onFocus={(e) => e.target.select()} /><IconButton label="Copiar link" icon={Copy} onClick={() => navigator.clipboard.writeText(invite.link!).then(() => toast.success("Link copiado"), () => toast.error("Selecione e copie o link."))} /></div></div>
          : invite && <form id="convite" className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate({ email: invite.email, role: invite.role }); }}><Field label="E-mail">{(p) => <input {...p} type="email" required className="field" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />}</Field><Field label="Perfil" hint={ABOUT[invite.role]}>{(p) => <select {...p} className="field" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as RoleName })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field></form>}
      </Modal>
      <Confirm open={!!removing} title={`Remover ${removing?.name ?? ""}`} text="A pessoa perde o acesso ao espaço, e as tarefas dela ficam sem responsável." action="Remover" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!.id)} />
    </>
  );
}
