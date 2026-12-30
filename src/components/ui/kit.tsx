"use client";
import * as D from "@radix-ui/react-dialog";
import * as T from "@radix-ui/react-tooltip";
import clsx from "clsx";
import { LoaderCircle, X, type LucideIcon } from "lucide-react";
import { useId, useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "default" | "ghost" | "danger"; loading?: boolean; icon?: LucideIcon; ref?: Ref<HTMLButtonElement> };
const VARIANT = {
  primary: "bg-plum text-white hover:bg-plum-dark active:bg-[#4d2039]",
  default: "border bg-white hover:bg-wash active:bg-panel",
  ghost: "hover:bg-panel active:bg-[#ded9e4]",
  danger: "bg-rust text-white hover:bg-[#952d23] active:bg-[#7c241c]",
};
export function Button({ variant = "default", loading, icon: Icon, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || loading} className={clsx("inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50", !children && "w-8 px-0!", VARIANT[variant], className)} {...props}>
      {loading ? <LoaderCircle size={16} className="animate-spin" /> : Icon && <Icon size={16} />}
      {children}
    </button>
  );
}

export function Tip({ label, children, side = "bottom" }: { label: string; children: ReactNode; side?: "bottom" | "right" | "top" }) {
  return (
    <T.Root delayDuration={300}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className="z-[80] rounded-sm bg-ink px-2 py-1 text-xs text-white">{label}</T.Content>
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
        <D.Overlay className="fixed inset-0 z-50 bg-ink/45" />
        <D.Content aria-describedby={description ? undefined : ""} className={clsx("outline-none fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg bg-white shadow-2xl", { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" }[size])}>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <D.Title className="text-lg font-semibold">{title}</D.Title>
            <D.Close asChild><Button variant="ghost" icon={X} aria-label="Fechar" /></D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            {description && <D.Description className="mb-4 text-soft">{description}</D.Description>}
            {children}
          </div>
          {footer && <div className="flex justify-end gap-2 border-t px-5 py-3">{footer}</div>}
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
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium">{label}</label>
      {children({ id, "aria-invalid": !!error || undefined, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={clsx("mt-1 text-xs", error ? "text-rust" : "text-soft")}>{note}</p>}
    </div>
  );
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("").toUpperCase();
export function Avatar({ person, size = 24 }: { person?: { name: string; avatarColor: string } | null; size?: number }) {
  return (
    <span title={person?.name ?? "Sem responsável"} style={{ width: size, height: size, fontSize: size * 0.4, background: person?.avatarColor }} className={clsx("inline-grid shrink-0 place-items-center rounded-full font-semibold select-none", person ? "text-white" : "border border-dashed border-[#a79fb3] text-soft")}>
      <span aria-hidden>{person ? initials(person.name) : "?"}</span>
      <span className="sr-only">{person?.name ?? "Sem responsável"}</span>
    </span>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={clsx("animate-pulse rounded-md bg-panel", className)} />;
export const PageSkeleton = () => (
  <div className="space-y-4 p-6" role="status" aria-label="Carregando">
    <Skeleton className="h-7 w-56" /><Skeleton className="h-9 w-full max-w-xl" />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>
  </div>
);

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 px-4 py-12 text-center">
      <p className="font-semibold">{title}</p><p className="text-soft">{text}</p>{action && <div className="mt-2">{action}</div>}
    </div>
  );
}
export const ErrorState = ({ error }: { error: Error }) => <Empty title="Não foi possível carregar" text={error.message} action={<Button onClick={() => location.reload()}>Tentar de novo</Button>} />;
