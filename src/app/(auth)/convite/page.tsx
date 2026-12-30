"use client";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AuthForm } from "@/components/layout/auth-form";
import { Skeleton } from "@/components/ui/kit";
import { api } from "@/lib/api";

const password = z.string().min(8, "Use pelo menos 8 caracteres.");
function Invite() {
  const token = useSearchParams().get("token") ?? "";
  const { data, error } = useQuery({ queryKey: ["invite", token], queryFn: () => api<{ email: string; workspace: string; hasAccount: boolean }>("GET", `/auth/invite/${token}`), retry: false, refetchInterval: false });
  if (error) return <><h1 className="text-xl">Convite indisponível</h1><p className="mt-1 text-soft">{error.message} Peça outro a quem convidou você.</p></>;
  if (!data) return <Skeleton className="h-40" />;
  const name = { name: "name", label: "Nome", autoComplete: "name" };
  return <AuthForm title={`Participar de ${data.workspace}`} text={data.hasAccount ? `Confirme a senha da conta ${data.email}.` : `Crie a conta de ${data.email}.`} path={`/auth/invite/${token}`} schema={data.hasAccount ? z.object({ password }) : z.object({ name: z.string().trim().min(2, "Informe seu nome."), password })} submit="Aceitar convite" inputs={[...(data.hasAccount ? [] : [name]), { name: "password", label: "Senha", type: "password" }]} />;
}
export default function Page() {
  return <Suspense><Invite /></Suspense>;
}
