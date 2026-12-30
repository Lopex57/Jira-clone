export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua rede e tente de novo.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith("/auth")) window.location.assign("/entrar");
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Algo falhou. Tente de novo.");
  return data as T;
}
