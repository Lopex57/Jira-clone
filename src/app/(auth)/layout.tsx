import type { ReactNode } from "react";
import { Logo } from "@/components/ui/marks";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-wash px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-2xl font-bold tracking-tight"><Logo size={32} />Trama</div>
        <div className="panel p-6">{children}</div>
      </div>
    </main>
  );
}
