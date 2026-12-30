"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** A tarefa aberta fica no endereço (?tarefa=DEV-1), então o link pode ser compartilhado. */
export function useIssueParam() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const open = useCallback(
    (key: string | null) => {
      const next = new URLSearchParams(params);
      if (key) next.set("tarefa", key);
      else next.delete("tarefa");
      const query = next.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, params],
  );
  return { openKey: params.get("tarefa"), open };
}
