import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Хранилище файлов и аудио.
 * Разработка — локальная папка STORAGE_DIR. Прод — S3-совместимое хранилище в РК
 * (Yandex Object Storage kz1): заменить реализацию put/get, интерфейс не менять.
 *
 * Ключи: u/<userId>/... — личные файлы ученика; s/<schoolId>/... — файлы школы.
 * Отдача — через /api/files/<key> с проверкой доступа.
 */
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? ".data/uploads");

function safe(key: string) {
  const p = path.resolve(/*turbopackIgnore: true*/ ROOT, key);
  if (!p.startsWith(ROOT + path.sep)) throw new Error("bad key");
  return p;
}

/**
 * Белый список загружаемых файлов: тип определяет сервер по расширению,
 * Content-Type из браузера не используется (иначе text/html → XSS при отдаче).
 */
export const UPLOAD_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp4: "audio/mp4",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

export const AUDIO_EXT = new Set(["webm", "ogg", "mp4", "m4a", "mp3", "wav"]);

/** Тип по расширению имени файла или null, если такие файлы не принимаем. */
export function contentTypeForName(name: string): { ext: string; contentType: string } | null {
  const ext = (name.includes(".") ? name.split(".").pop() ?? "" : "").toLowerCase();
  const contentType = Object.hasOwn(UPLOAD_TYPES, ext) ? UPLOAD_TYPES[ext] : undefined;
  return contentType ? { ext, contentType } : null;
}

/** Тип из белого списка? (для отдачи старых объектов с произвольным типом) */
export function isAllowedContentType(t: string) {
  return t === "image/webp" || Object.values(UPLOAD_TYPES).includes(t);
}

/** Сигнатура аудиофайла: webm/ogg/mp4(m4a)/wav/mp3. Возвращает расширение или null. */
export function sniffAudio(b: Uint8Array): "webm" | "ogg" | "m4a" | "wav" | "mp3" | null {
  if (b.length < 12) return null;
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return "ogg"; // OggS
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return "m4a"; // ftyp
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return "wav"; // RIFF
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return "mp3"; // ID3
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "mp3"; // кадр MPEG
  return null;
}

/**
 * Читает тело запроса не больше max байт. Content-Length обязателен (411) и
 * проверяется до чтения (413); если тело на деле длиннее — чтение обрывается (413).
 */
export async function readBodyLimited(
  req: Request,
  max: number,
): Promise<{ ok: true; data: Uint8Array } | { ok: false; status: 400 | 411 | 413 }> {
  const raw = req.headers.get("content-length");
  if (raw === null || !/^\d+$/.test(raw.trim())) return { ok: false, status: 411 };
  if (Number(raw) > max) return { ok: false, status: 413 };
  if (!req.body) return { ok: false, status: 400 };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return { ok: false, status: 413 };
    }
    chunks.push(value);
  }
  const data = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    data.set(c, off);
    off += c.byteLength;
  }
  return { ok: true, data };
}

export function newKey(owner: { userId?: string; schoolId?: string }, folder: string, ext: string) {
  const base = owner.schoolId ? `s/${owner.schoolId}` : `u/${owner.userId}`;
  return `${base}/${folder}/${crypto.randomUUID()}.${ext.replace(/^\./, "")}`;
}

/**
 * Где лежат файлы: "fs" — папка STORAGE_DIR, "db" — таблица stored_object.
 * На Vercel диск временный, поэтому там по умолчанию база.
 */
const BACKEND = process.env.STORAGE_BACKEND ?? (process.env.VERCEL ? "db" : "fs");

export async function putObject(key: string, data: Uint8Array, contentType: string) {
  safe(key);
  if (BACKEND === "db") {
    const { db } = await import("@/lib/db");
    const { storedObject } = await import("@/lib/db/schema");
    const buf = Buffer.from(data);
    await db
      .insert(storedObject)
      .values({ key, contentType, data: buf })
      .onConflictDoUpdate({ target: storedObject.key, set: { contentType, data: buf } });
    return key;
  }
  const p = safe(key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
  await writeFile(`${p}.meta`, JSON.stringify({ contentType }));
  return key;
}

export async function getObject(key: string) {
  safe(key);
  if (BACKEND === "db") {
    const { db } = await import("@/lib/db");
    const { storedObject } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");
    const row = await db.query.storedObject.findFirst({ where: eq(storedObject.key, key) });
    if (!row) throw new Error("not found");
    return { data: row.data, contentType: row.contentType };
  }
  const p = safe(key);
  const [data, meta] = await Promise.all([readFile(p), readFile(`${p}.meta`, "utf8").catch(() => "{}")]);
  const { contentType = "application/octet-stream" } = JSON.parse(meta) as { contentType?: string };
  return { data, contentType };
}

/** Адрес файла для <audio>/<a href>. */
export function fileUrl(key: string) {
  return `/api/files/${key}`;
}
