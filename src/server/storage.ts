import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { del, get, put } from "@vercel/blob";
import { onVercel } from "./env";

/** Anexos: armazenamento privado da Vercel quando publicado lá; pasta local nos demais casos. */
const uploadDir = () => resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || "./uploads");
const pathname = (key: string) => `anexos/${key}`;

export async function saveFile(key: string, bytes: Buffer, contentType: string) {
  if (onVercel()) return void (await put(pathname(key), bytes, { access: "private", contentType }));
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(join(uploadDir(), key), bytes);
}

export async function readStoredFile(key: string): Promise<Uint8Array<ArrayBuffer> | ReadableStream<Uint8Array> | null> {
  if (onVercel()) {
    const result = await get(pathname(key), { access: "private" });
    return result?.statusCode === 200 ? result.stream : null;
  }
  return readFile(join(uploadDir(), key)).then((b) => new Uint8Array(b), () => null);
}

export async function removeFile(key: string) {
  if (onVercel()) await del(pathname(key)).catch((e) => console.error("Anexo não removido do armazenamento:", e));
  else await unlink(join(uploadDir(), key)).catch(() => {});
}
