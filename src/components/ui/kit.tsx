"use client";
import * as D from "@radix-ui/react-dialog";
import * as T from "@radix-ui/react-tooltip";
import clsx from "clsx";
import { LoaderCircle, X, type LucideIcon } from "lucide-react";
import { useId, useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "default" | "ghost" | "danger"; loading?: boolean; icon?: LucideIcon; ref?: Ref<HTMLButtonElement> };
const VARIANT = {
  primary: "bg-ion text-on-ion font-semibold hover:bg-ion-strong",
  default: "border-[1.5px] border-edge hover:bg-tint",
  ghost: "hover:bg-tint",
  danger: "bg-ember text-alert font-semibold hover:ring-2 hover:ring-alert",
};
export const buttonClass = (variant: keyof typeof VARIANT = "default", className?: string) =>
  clsx("inline-flex h-10 items-center justify-center gap-2 rounded-full px-4.5 text-[15px] font-medium whitespace-nowrap transition-colors disabled:opacity-50", VARIANT[variant], className);
export function Button({ variant = "default", loading, icon: Icon, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || loading} className={buttonClass(variant, clsx(!children && "w-10 shrink-0 px-0!", className))} {...props}>
      {loading ? <LoaderCircle size={16} className="animate-spin" /> : Icon && <Icon size={18} />}
      {children}
    </button>
  );
}

/** Escolha entre poucas opções lado a lado. Como abas, usa os papéis de aba. */
export function Segments<T extends string>({ label, options, value, onChange, tabs, className }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; tabs?: boolean; className?: string }) {
  return (
    <div role={tabs ? "tablist" : "group"} aria-label={label} className={clsx("flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-ground p-1", className)}>
      {options.map(([id, text]) => {
        const on = value === id;
        return <button key={id} type="button" onClick={() => onChange(id)} {...(tabs ? { role: "tab", "aria-selected": on } : { "aria-pressed": on })} className={clsx("h-9 rounded-full px-4 whitespace-nowrap -outline-offset-2", on ? "bg-card font-semibold" : "font-medium text-soft hover:text-ink")}>{text}</button>;
      })}
    </div>
  );
}

export function Tip({ label, children, side = "bottom" }: { label: string; children: ReactNode; side?: "bottom" | "right" | "top" }) {
  return (
    <T.Root delayDuration={300}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className="z-[80] rounded-full bg-ink px-3 py-1 text-[13px] text-ground">{label}</T.Content>
      </T.Portal>
    </T.Root>
  );
}

export function IconButton({ label, side, ...props }: ButtonProps & { label: string; side?: "bottom" | "right" | "top" }) {
  return <Tip label={label} side={side}><Button variant="ghost" aria-label={label} {...props} /></Tip>;
}

export function Modal({ title, open, onClose, children, footer, size = "md", description }: { title: string; open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg"; description?: string }) {
  return (
    <D.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[#06100f]/50" />
        <D.Content aria-describedby={description ? undefined : ""} className={clsx("outline-none fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl bg-sheet shadow-2xl", { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" }[size])}>
          <div className="flex items-center justify-between py-4 pr-4 pl-6">
            <D.Title className="text-2xl font-light tracking-tight">{title}</D.Title>
            <D.Close asChild><Button variant="ghost" icon={X} aria-label="Fechar" /></D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6">
            {description && <D.Description className="mb-4 text-soft">{description}</D.Description>}
            {children}
          </div>
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-6 pb-5">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Confirm({ title, text, action, open, onClose, onConfirm, loading, phrase }: { title: string; text: string; action: string; open: boolean; onClose: () => void; onConfirm: () => void; loading?: boolean; phrase?: string }) {
  const [typed, setTyped] = useState("");
  return (
    <Modal title={title} open={open} onClose={onClose} size="sm" description={text} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="danger" loading={loading} disabled={!!phrase && typed !== phrase} onClick={onConfirm}>{action}</Button></>}>
      {phrase && <Field label={`Digite ${phrase} para confirmar`}>{(p) => <input {...p} className="field" value={typed} onChange={(e) => setTyped(e.target.value)} />}</Field>}
    </Modal>
  );
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; className?: string; children: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block pl-1 text-sm font-semibold">{label}</label>
      {children({ id, "aria-invalid": !!error || undefined, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={clsx("mt-1.5 pl-1 text-[13px]", error ? "font-medium text-alert" : "text-soft")}>{note}</p>}
    </div>
  );
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("").toUpperCase();
export function Avatar({ person, size = 24 }: { person?: { name: string; avatarColor: string } | null; size?: number }) {
  return (
    <span title={person?.name ?? "Sem responsável"} style={{ width: size, height: size, fontSize: size * 0.4, background: person ? `color-mix(in srgb, ${person.avatarColor} 24%, var(--card))` : undefined }} className={clsx("inline-grid shrink-0 place-items-center rounded-full font-semibold select-none", person ? "text-ink" : "border-2 border-dotted border-edge text-soft")}>
      <span aria-hidden>{person ? initials(person.name) : "?"}</span>
      <span className="sr-only">{person?.name ?? "Sem responsável"}</span>
    </span>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={clsx("animate-pulse rounded-2xl bg-ground", className)} />;
export const PageSkeleton = () => (
  <div className="space-y-4 p-6" role="status" aria-label="Carregando">
    <Skeleton className="h-7 w-56" /><Skeleton className="h-9 w-full max-w-xl" />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>
  </div>
);

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 px-4 py-12 text-center">
      <svg width="132" height="8" aria-hidden className="mb-2 text-edge"><line x1="4" x2="130" y1="4" y2="4" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 12" /></svg>
      <p className="text-xl font-light">{title}</p><p className="text-soft">{text}</p>{action && <div className="mt-2">{action}</div>}
    </div>
  );
}
export const ErrorState = ({ error }: { error: Error }) => <Empty title="Não foi possível carregar" text={error.message} action={<Button onClick={() => location.reload()}>Tentar de novo</Button>} />;
