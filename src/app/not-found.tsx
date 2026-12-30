import Link from "next/link";
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1>Página não encontrada</h1><p className="mt-2 text-soft">O endereço pode ter mudado.</p><Link href="/" className="mt-4 inline-block text-plum underline">Ir para a visão geral</Link></div></main>;
}
