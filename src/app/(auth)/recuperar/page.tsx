"use client";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { AuthForm } from "@/components/layout/auth-form";

const schema = z.object({ email: z.email("Informe um e-mail válido.") });
export default function Page() {
  const [sent, setSent] = useState<boolean | null>(null);
  if (sent === false) return <div className="space-y-2"><h1 className="text-xl">O e-mail não foi enviado</h1><p className="text-soft">O envio de e-mails deste site não está funcionando. Avise quem administra o site e tente de novo depois.</p><Link href="/entrar" className="text-plum underline">Voltar para a entrada</Link></div>;
  if (sent) return <div className="space-y-2"><h1 className="text-xl">Confira seu e-mail</h1><p className="text-soft">Se houver uma conta com esse endereço, enviamos um link válido por uma hora. Veja também a caixa de spam.</p><Link href="/entrar" className="text-plum underline">Voltar para a entrada</Link></div>;
  return <AuthForm title="Recuperar senha" text="Enviaremos um link para criar uma nova senha." path="/auth/forgot" schema={schema} submit="Enviar link" onDone={(r) => setSent((r as { emailed: boolean }).emailed)} inputs={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }]} footer={<Link href="/entrar">Voltar</Link>} />;
}
