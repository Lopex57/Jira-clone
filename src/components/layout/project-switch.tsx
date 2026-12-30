"use client";
import { usePathname, useRouter } from "next/navigation";
import { useProjects } from "@/hooks/queries";

/** Troca de projeto mantendo a tela atual. */
export function ProjectSwitch({ current }: { current: string }) {
  const { data } = useProjects();
  const router = useRouter();
  const page = usePathname().split("/")[3];
  return <select aria-label="Projeto" className="field h-8 w-auto max-w-56 py-0" value={current} onChange={(e) => router.push(`/p/${e.target.value}/${page}`)}>{data?.filter((p) => !p.archived || p.key === current).map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select>;
}
