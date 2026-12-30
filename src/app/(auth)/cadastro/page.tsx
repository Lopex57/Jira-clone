"use client";
import Link from "next/link";
import { z } from "zod";
import { AuthForm } from "@/components/layout/auth-form";

const schema = z.object({ name: z.string().trim().min(2, "Informe seu nome."), email: z.email("Informe um e-mail válido."), password: z.string().min(8, "Use pelo menos 8 caracteres."), jobTitle: z.string(), workspace: z.string() });
export default function Page() {
  return (
    <AuthForm title="Criar conta" text="Você começa com um espaço próprio e pode convidar sua equipe depois." path="/auth/register" schema={schema} submit="Criar conta"
      inputs={[{ name: "name", label: "Nome", autoComplete: "name" }, { name: "email", label: "E-mail", type: "email", autoComplete: "email" }, { name: "password", label: "Senha", type: "password", autoComplete: "new-password", hint: "Pelo menos 8 caracteres." }, { name: "jobTitle", label: "Cargo (opcional)" }, { name: "workspace", label: "Nome do espaço (opcional)" }]}
      footer={<Link href="/entrar">Já tenho conta</Link>} />
  );
}
