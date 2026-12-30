"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AuthForm } from "@/components/layout/auth-form";

const schema = z.object({ password: z.string().min(8, "Use pelo menos 8 caracteres.") });
function Reset() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  return <AuthForm title="Criar nova senha" text="Ao salvar, todas as sessões abertas são encerradas." path="/auth/reset" extra={{ token }} schema={schema} submit="Salvar senha" onDone={() => { toast.success("Senha salva. Entre com ela."); router.replace("/entrar"); }} inputs={[{ name: "password", label: "Nova senha", type: "password", autoComplete: "new-password" }]} />;
}
export default function Page() {
  return <Suspense><Reset /></Suspense>;
}
