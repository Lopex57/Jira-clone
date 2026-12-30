const TEXT: Record<string, string> = { txt: "text/plain", log: "text/plain", md: "text/plain", csv: "text/csv", json: "application/json", sql: "text/plain" };
const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** Decide o tipo pelo conteúdo, não pelo que o navegador declarou. HTML e SVG ficam de fora por poderem executar código. */
export function sniff(bytes: Buffer, name: string): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const hex = bytes.subarray(0, 8).toString("hex");
  if (hex.startsWith("89504e470d0a1a0a")) return "image/png";
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("47494638")) return "image/gif";
  if (hex.startsWith("52494646") && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (hex.startsWith("255044462d")) return "application/pdf";
  if (hex.startsWith("504b0304")) return OFFICE[ext] ?? "application/zip";
  if (TEXT[ext] && !bytes.includes(0)) return TEXT[ext];
  return null;
}
