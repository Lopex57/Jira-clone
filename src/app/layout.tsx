import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/styles/globals.css";
import { Providers } from "@/components/layout/providers";
import { THEME_SCRIPT } from "@/lib/theme-script";

export const metadata: Metadata = { title: { default: "Eixo", template: "%s | Eixo" }, description: "Gestão de projetos, quadros e sprints" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head><body><Providers>{children}</Providers></body></html>;
}
