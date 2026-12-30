"use client";
import Link from "next/link";
import { z } from "zod";
import { AuthForm } from "@/components/layout/auth-form";

const schema = z.object({ email: z.email("Informe um e-mail válido."), password: z.string().min(1, "Informe sua senha.") });
export default function Page() {
  return <AuthForm title="Entrar" path="/auth/login" schema={schema} submit="Entrar" inputs={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }, { name: "password", label: "Senha", type: "password", autoComplete: "current-password" }]} footer={<><Link href="/cadastro">Criar conta</Link><Link href="/recuperar">Esqueci a senha</Link></>} />;
}
