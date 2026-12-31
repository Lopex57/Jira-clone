"use client";
import { useSyncExternalStore } from "react";

const isDark = () => document.documentElement.classList.contains("escuro");
function subscribe(changed: () => void) {
  const watch = new MutationObserver(changed);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => watch.disconnect();
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const toggle = () => {
    document.documentElement.classList.toggle("escuro", !dark);
    try { localStorage.setItem("tema", dark ? "claro" : "escuro"); } catch { /* sem armazenamento, vale só nesta visita */ }
  };
  return { dark, toggle };
}
