import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

/** Painel da marca ao lado do formulário. No celular fica só o logotipo. O painel é sempre escuro, nos dois temas. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh gap-3 p-2 lg:p-3">
      <div className="relative hidden w-[46%] shrink-0 overflow-hidden rounded-[40px] bg-[#0a1416] text-[#eaf3f3] [--ion:#5cebdd] lg:grid lg:place-items-center">
        <svg aria-hidden viewBox="0 0 860 860" preserveAspectRatio="xMidYMid slice" fill="none" strokeWidth="150" className="absolute inset-0 size-full">
          <path d="M20 -130A640 640 0 0 1 20 990" stroke="#101e22" /><path d="M840 -130A640 640 0 0 0 840 990" stroke="#0f2a2b" />
        </svg>
        <div className="relative w-3/5 max-w-100 [&_svg]:h-auto [&_svg]:w-full"><Logo height={110} label="Eixo" /></div>
      </div>
      <div className="grid flex-1 place-items-center rounded-3xl bg-sheet px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-9 lg:hidden"><Logo height={30} label="Eixo" /></div>
          {children}
        </div>
      </div>
    </main>
  );
}
