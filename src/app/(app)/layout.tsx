import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { actorFromCookie } from "@/server/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await actorFromCookie((await headers()).get("cookie")))) redirect("/entrar");
  return <Suspense><AppShell>{children}</AppShell></Suspense>;
}
