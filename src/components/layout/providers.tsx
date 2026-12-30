"use client";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchInterval: 120_000 } } }));
  return <QueryClientProvider client={client}><TooltipProvider>{children}<Toaster position="bottom-left" richColors closeButton /></TooltipProvider></QueryClientProvider>;
}
