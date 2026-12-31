import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex justify-center"><Logo height={34} label="Eixo" /></div>
        <div className="panel p-6">{children}</div>
      </div>
    </main>
  );
}
