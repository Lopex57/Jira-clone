import { z } from "zod";
import { Prisma } from "./db";
import { actorFromCookie, type Actor } from "./auth";
import { appUrl, onVercel } from "./env";
import { HttpError } from "./errors";

z.config(z.locales.pt());

type Handler<A> = (ctx: { actor: A; params: Record<string, string>; query: URLSearchParams; req: Request }) => Promise<unknown>;
type Route = { method: string; parts: string[]; handler: Handler<Actor | null>; isPublic: boolean; isHook: boolean };

const routes: Route[] = [];
const add = (method: string, path: string, handler: Handler<never>, isPublic: boolean, isHook = false) =>
  routes.push({ method, parts: path.split("/").filter(Boolean), handler: handler as Handler<Actor | null>, isPublic, isHook });

/** Rota que exige sessão. */
export const route = (method: string, path: string, handler: Handler<Actor>) => add(method, path, handler, false);
/** Rota sem sessão (entrada, cadastro, recuperação). */
export const publicRoute = (method: string, path: string, handler: Handler<null>) => add(method, path, handler, true);
/** Aviso de outro sistema: sem sessão nem Origin. O próprio tratamento precisa conferir a assinatura. */
export const hookRoute = (method: string, path: string, handler: Handler<null>) => add(method, path, handler, true, true);

function match(method: string, path: string[]) {
  let best: { route: Route; params: Record<string, string>; statics: number } | null = null;
  for (const r of routes) {
    if (r.method !== method || r.parts.length !== path.length) continue;
    const params: Record<string, string> = {};
    let statics = 0;
    const ok = r.parts.every((p, i) => {
      if (p.startsWith(":")) return (params[p.slice(1)] = decodeURIComponent(path[i])), true;
      statics++;
      return p === path[i];
    });
    if (ok && (!best || statics > best.statics)) best = { route: r, params, statics };
  }
  return best;
}

const buckets = new Map<string, { count: number; resetAt: number }>();
/** Limite em memória: vale por processo. Com várias instâncias, trocar por Redis. */
export function rateLimit(key: string, max: number, windowMs = 60_000) {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) return void buckets.set(key, { count: 1, resetAt: now + windowMs });
  if (++bucket.count > max) throw new HttpError(429, "Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.");
}

/** Cabeçalhos que o visitante não consegue forjar: a Vercel escreve x-real-ip; o server.ts escreve x-trama-ip. */
export const clientIp = (req: Request) => req.headers.get(onVercel() ? "x-real-ip" : "x-trama-ip") ?? "local";

function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const allowed = [req.headers.get("host"), new URL(appUrl()).host];
  if (!origin || !allowed.includes(URL.canParse(origin) ? new URL(origin).host : "")) {
    throw new HttpError(403, "Origem da requisição não autorizada.");
  }
}

export async function parse<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "O corpo da requisição não é um JSON válido.");
  }
  return schema.parse(json);
}

export async function dispatch(req: Request, path: string[]) {
  try {
    const found = match(req.method, path);
    if (!found) throw new HttpError(404, "Rota inexistente.");
    if (req.method !== "GET" && !found.route.isHook) checkOrigin(req);
    const actor = found.route.isPublic ? null : await actorFromCookie(req.headers.get("cookie"));
    if (!found.route.isPublic && !actor) throw new HttpError(401, "Sua sessão terminou. Entre novamente.");
    if (actor) rateLimit(`u:${actor.userId}`, 1200);
    const result = await found.route.handler({ actor, params: found.params, query: new URL(req.url).searchParams, req });
    return result instanceof Response ? result : Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown) {
  if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return Response.json({ error: issue.message, field: issue.path.join(".") }, { status: 422 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return Response.json({ error: "Já existe um registro com esse nome ou chave." }, { status: 409 });
    if (error.code === "P2025") return Response.json({ error: "Não encontramos esse item." }, { status: 404 });
    if (error.code === "P2003") return Response.json({ error: "Este item ainda está em uso." }, { status: 409 });
  }
  console.error(error);
  return Response.json({ error: "Algo falhou no servidor. Tente de novo." }, { status: 500 });
}
