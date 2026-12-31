"use client";
import { useRef, useState } from "react";
import { Avatar, Button, Confirm } from "@/components/ui/kit";
import { useAction, useMe } from "@/hooks/queries";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import type { IssueDetail, Person } from "@/lib/types";

/** Área de texto com sugestão de pessoas ao digitar @. */
function MentionBox({ value, onChange, people, label, autoFocus }: { value: string; onChange: (v: string) => void; people: Person[]; label: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const found = query === null ? [] : people.filter((p) => p.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
  const pick = (p: Person) => {
    const at = ref.current!.selectionStart;
    const start = value.slice(0, at).lastIndexOf("@");
    onChange(`${value.slice(0, start)}@${p.name} ${value.slice(at)}`);
    setQuery(null);
    ref.current!.focus();
  };
  return (
    <div className="relative">
      <textarea ref={ref} aria-label={label} autoFocus={autoFocus} rows={3} className="field resize-y" placeholder="Escreva um comentário. Use @ para mencionar alguém." value={value}
        onChange={(e) => { onChange(e.target.value); const m = /(?:^|\s)@([^\s@]*)$/.exec(e.target.value.slice(0, e.target.selectionStart)); setQuery(m ? m[1] : null); setCursor(0); }}
        onKeyDown={(e) => {
          if (!found.length) return;
          if (e.key === "ArrowDown") e.preventDefault(), setCursor((c) => (c + 1) % found.length);
          if (e.key === "ArrowUp") e.preventDefault(), setCursor((c) => (c + found.length - 1) % found.length);
          if (e.key === "Enter" || e.key === "Tab") e.preventDefault(), pick(found[cursor]);
          if (e.key === "Escape") e.stopPropagation(), setQuery(null);
        }} />
      {found.length > 0 && <ul className="absolute z-10 w-64 rounded-xl border bg-card p-1.5 shadow-lg">{found.map((p, i) => <li key={p.id}><button type="button" onMouseDown={(e) => (e.preventDefault(), pick(p))} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left ${i === cursor ? "bg-tint" : ""}`}><Avatar person={p} size={20} />{p.name}</button></li>)}</ul>}
    </div>
  );
}

function Body({ text, people }: { text: string; people: Person[] }) {
  const names = people.map((p) => p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const parts = names.length ? text.split(new RegExp(`(@(?:${names.join("|")}))`)) : [text];
  return <p className="break-words whitespace-pre-wrap">{parts.map((p, i) => (i % 2 ? <span key={i} className="rounded-full bg-tint px-2 font-medium text-ink">{p}</span> : p))}</p>;
}

export function Comments({ issue, people, canComment }: { issue: IssueDetail; people: Person[]; canComment: boolean }) {
  const { data: me } = useMe();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const add = useAction((body: string) => api("POST", `/issues/${issue.id}/comments`, { body }), { onSuccess: () => setText("") });
  const edit = useAction((c: { id: string; body: string }) => api("PATCH", `/comments/${c.id}`, { body: c.body }), { onSuccess: () => setEditing(null) });
  const remove = useAction((id: string) => api("DELETE", `/comments/${id}`), { success: "Comentário excluído", onSuccess: () => setRemoving(null) });
  return (
    <div className="space-y-4">
      {canComment && <div className="space-y-2"><MentionBox label="Novo comentário" people={people} value={text} onChange={setText} /><Button variant="primary" disabled={!text.trim()} loading={add.isPending} onClick={() => add.mutate(text)}>Comentar</Button></div>}
      {!issue.commentList.length && <p className="text-soft">Nenhum comentário ainda.</p>}
      {[...issue.commentList].reverse().map((c) => (
        <article key={c.id} className="flex gap-3">
          <Avatar person={c.author} size={36} />
          <div className="min-w-0 flex-1 rounded-xl bg-ground px-4 py-3">
            <p><strong className="font-semibold">{c.author.name}</strong> <span className="text-[13px] text-soft">{timeAgo(c.createdAt)}{c.edited && ", editado"}</span></p>
            {editing?.id === c.id ? <div className="mt-1 space-y-2"><MentionBox autoFocus label="Editar comentário" people={people} value={editing.body} onChange={(body) => setEditing({ id: c.id, body })} /><div className="flex gap-2"><Button variant="primary" loading={edit.isPending} disabled={!editing.body.trim()} onClick={() => edit.mutate(editing)}>Salvar</Button><Button onClick={() => setEditing(null)}>Cancelar</Button></div></div> : <Body text={c.body} people={people} />}
            {canComment && c.authorId === me?.id && editing?.id !== c.id && <div className="mt-1.5 flex gap-4 text-[13px] text-soft"><button type="button" className="hover:text-ink hover:underline" onClick={() => setEditing({ id: c.id, body: c.body })}>Editar</button><button type="button" className="hover:text-alert hover:underline" onClick={() => setRemoving(c.id)}>Excluir</button></div>}
          </div>
        </article>
      ))}
      <Confirm open={!!removing} title="Excluir comentário" text="O comentário será apagado para todos." action="Excluir" loading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing!)} />
    </div>
  );
}
