/** Datas sem hora circulam como "AAAA-MM-DD" e são gravadas à meia-noite UTC. */
const TZ = process.env.APP_TIMEZONE || "America/Sao_Paulo";

export const toDay = (d: Date | string | null | undefined) =>
  d ? (typeof d === "string" ? d : d.toISOString()).slice(0, 10) : null;

/** Dia civil local de um instante. */
export const localDay = (d: Date | string = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));

export const fromDay = (s: string) => new Date(`${s}T00:00:00.000Z`);

export function addDays(day: string, n: number) {
  const d = fromDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d)!;
}

export const diffDays = (a: string, b: string) => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);

export function dayRange(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 1000; d = addDays(d, 1)) out.push(d);
  return out;
}

export const formatDay = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }) =>
  d ? new Intl.DateTimeFormat("pt-BR", { ...opts, timeZone: "UTC" }).format(fromDay(d.slice(0, 10))).replace(".", "") : "";

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `há ${Math.floor(s / 86400)} d`;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
}
