"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/**
 * O servidor avisa só o que mudou; os dados são buscados de novo pela API, que confere permissões.
 * Avisos em sequência são agrupados, o que evita buscas duplicadas.
 */
export function useRealtime() {
  const client = useQueryClient();
  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry = 1000;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<string>();
    const flush = () => {
      timer = undefined;
      // Durante uma alteração local, a própria mutação atualiza os dados ao terminar.
      if (client.isMutating()) return void (timer = setTimeout(flush, 200));
      const roots = new Set<string>(["dashboard"]);
      if (pending.has("notification")) ["notifications", "me"].forEach((k) => roots.add(k));
      if (pending.has("issue")) ["issues", "issue", "search", "activity", "report", "automations"].forEach((k) => roots.add(k));
      if (pending.has("sprint") || pending.has("project")) ["project", "projects", "issues", "issue", "activity", "report", "automations"].forEach((k) => roots.add(k));
      pending.clear();
      void client.invalidateQueries({ predicate: (q) => roots.has(String(q.queryKey[0])) });
    };
    const connect = () => {
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${process.env.NEXT_PUBLIC_REALTIME_PATH}`);
      socket.onopen = () => {
        if (retry > 1000) void client.invalidateQueries();
        retry = 1000;
        document.documentElement.dataset.live = "on";
      };
      socket.onmessage = (m) => {
        pending.add(JSON.parse(m.data).kind);
        timer ??= setTimeout(flush, 120);
      };
      socket.onclose = () => {
        document.documentElement.dataset.live = "off";
        if (!stopped) setTimeout(() => !stopped && connect(), (retry = Math.min(retry * 2, 30_000)));
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, [client]);
}
