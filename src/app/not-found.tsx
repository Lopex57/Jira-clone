import Link from "next/link";
import { Symbol } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh p-2 lg:p-3">
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-3xl bg-sheet p-6 text-center">
        <Symbol size={56} /><h1 className="mt-3">Página não encontrada</h1><p className="text-soft">O endereço pode ter mudado.</p>
        <Link href="/" className="mt-3 inline-flex h-10 items-center rounded-full bg-ion px-5 font-semibold text-on-ion hover:bg-ion-strong">Ir para a visão geral</Link>
      </div>
    </main>
  );
}
