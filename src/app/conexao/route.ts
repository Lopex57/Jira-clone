import { upgradeWebSocket } from "@vercel/functions";
import { authorizeSocket, addSocket } from "@/server/realtime";

export const dynamic = "force-dynamic";
/** Limite do plano gratuito. Ao fim dele, o navegador reconecta e busca os dados de novo. */
export const maxDuration = 300;

/**
 * Só atende na Vercel. No computador, o server.ts atende em /tempo-real. Os endereços são
 * diferentes porque o Next encerra conexões WebSocket que chegam em uma rota existente.
 */
export async function GET(req: Request) {
  if (!process.env.VERCEL) return new Response("Use o servidor iniciado por npm start ou npm run dev.", { status: 426 });
  const cookie = req.headers.get("cookie");
  const actor = await authorizeSocket(req.headers.get("origin"), req.headers.get("host"), cookie);
  if (!actor || !cookie) return new Response(null, { status: 401 });
  return upgradeWebSocket((ws) => addSocket(ws, actor, cookie), { maxPayload: 1024 });
}
