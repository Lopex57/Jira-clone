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
        <M.Content align={align} sideOffset={4} className="z-[60] max-h-[70vh] min-w-48 overflow-y-auto rounded-md border bg-white py-1 shadow-lg">
          {header && <div className="border-b px-3 py-2">{header}</div>}
          {items.map((item, i) =>
            !item ? null : item === "separator" ? <M.Separator key={i} className="my-1 h-px bg-line" /> : (
              <M.Item key={i} disabled={item.disabled} onSelect={item.onSelect} className={clsx("flex cursor-pointer items-center gap-2 px-3 py-1.5 outline-none data-disabled:opacity-50 data-highlighted:bg-wash", item.danger && "text-rust")}>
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
      <P.Portal><P.Content align={align} sideOffset={6} collisionPadding={8} className={clsx("z-[60] rounded-lg border bg-white shadow-xl", className)}>{children}</P.Content></P.Portal>
    </P.Root>
  );
}

/** Filtro de múltipla escolha. */
export function MultiFilter({ label, options, value, onChange }: { label: string; options: { id: string; label: string; icon?: ReactNode }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Popover className="max-h-80 w-60 overflow-y-auto p-1.5" trigger={<button type="button" className={clsx("h-8 rounded-md border px-2.5 text-sm font-medium whitespace-nowrap hover:bg-wash", value.length > 0 && "border-plum bg-plum-wash text-plum-dark")}>{label}{value.length > 0 && ` (${value.length})`}</button>}>
      {options.length === 0 && <p className="p-2 text-soft">Nenhuma opção ainda.</p>}
      {options.map((o) => (
        <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-wash">
          <input type="checkbox" className="accent-plum" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} />
          {o.icon}<span className="truncate">{o.label}</span>
        </label>
      ))}
      {value.length > 0 && <button type="button" className="mt-1 w-full rounded-sm border-t px-2 py-1.5 text-left text-plum hover:bg-wash" onClick={() => onChange([])}>Limpar</button>}
    </Popover>
  );
}
