"use client";
import { X } from "lucide-react";
import { useState } from "react";

/** Labels livres com sugestões das já usadas no espaço. */
export function LabelInput({ id, value, onChange, suggestions, disabled }: { id?: string; value: string[]; onChange: (v: string[]) => void; suggestions: string[]; disabled?: boolean }) {
  const [text, setText] = useState("");
  const add = () => {
    const label = text.trim().replace(/\s+/g, "-");
    if (label && !value.includes(label)) onChange([...value, label]);
    setText("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#c9c3d1] bg-white p-1 focus-within:border-plum">
      {value.map((l) => <span key={l} className="flex items-center gap-1 rounded-sm bg-panel px-1.5 py-0.5 text-xs">{l}{!disabled && <button type="button" aria-label={`Remover ${l}`} onClick={() => onChange(value.filter((v) => v !== l))}><X size={12} /></button>}</span>)}
      {!disabled && <input id={id} list="labels-usadas" className="min-w-20 flex-1 px-1 py-0.5 text-sm outline-none" placeholder={value.length ? "" : "Digite e tecle Enter"} value={text} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") e.preventDefault(), add(); }} />}
      <datalist id="labels-usadas">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  );
}

export function CheckList({ options, value, onChange, empty, disabled }: { options: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void; empty: string; disabled?: boolean }) {
  if (!options.length) return <p className="text-soft">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {options.map((o) => <label key={o.id} className="flex items-center gap-1.5"><input type="checkbox" disabled={disabled} className="accent-plum" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} />{o.name}</label>)}
    </div>
  );
}
