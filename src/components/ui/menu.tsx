"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import * as P from "@radix-ui/react-popover";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type MenuItem = { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean; disabled?: boolean } | "separator" | false | null | undefined;

export function Menu({ trigger, items, header, align = "end" }: { trigger: ReactNode; items: MenuItem[]; header?: ReactNode; align?: "start" | "end" }) {
  return (
    <M.Root modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align={align} sideOffset={4} className="z-[60] max-h-[70vh] min-w-48 overflow-y-auto rounded-xl border bg-card p-2 shadow-xl">
          {header && <div className="mb-1 border-b px-3 pt-1 pb-2.5">{header}</div>}
          {items.map((item, i) =>
            !item ? null : item === "separator" ? <M.Separator key={i} className="my-1 h-px bg-line" /> : (
              <M.Item key={i} disabled={item.disabled} onSelect={item.onSelect} className={clsx("flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 outline-none data-disabled:opacity-50 data-highlighted:bg-tint", item.danger && "text-alert")}>
                {item.icon && <item.icon size={16} />}{item.label}
              </M.Item>
            ),
          )}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

export function Popover({ trigger, children, className, align = "start", open, onOpenChange }: { trigger: ReactNode; children: ReactNode; className?: string; align?: "start" | "end"; open?: boolean; onOpenChange?: (v: boolean) => void }) {
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal><P.Content align={align} sideOffset={6} collisionPadding={8} className={clsx("z-[60] rounded-2xl border bg-card shadow-xl", className)}>{children}</P.Content></P.Portal>
    </P.Root>
  );
}

/** Filtro de múltipla escolha. */
export function MultiFilter({ label, options, value, onChange }: { label: string; options: { id: string; label: string; icon?: ReactNode }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Popover className="max-h-80 w-64 overflow-y-auto p-2" trigger={<button type="button" className={clsx("h-10 rounded-full border-[1.5px] border-edge px-4 font-medium whitespace-nowrap hover:bg-tint", value.length > 0 && "border-ion! bg-tint")}>{label}{value.length > 0 && ` (${value.length})`}</button>}>
      {options.length === 0 && <p className="p-2 text-soft">Nenhuma opção ainda.</p>}
      {options.map((o) => (
        <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 hover:bg-tint">
          <input type="checkbox" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} />
          {o.icon}<span className="truncate">{o.label}</span>
        </label>
      ))}
      {value.length > 0 && <button type="button" className="mt-1 w-full rounded-md px-3 py-2 text-left font-medium text-ion hover:bg-tint" onClick={() => onChange([])}>Limpar</button>}
    </Popover>
  );
}
