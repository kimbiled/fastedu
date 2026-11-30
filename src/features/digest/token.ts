import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Подписанная ссылка на месячный PDF-отчёт для родителя (из WhatsApp-сообщения).
 *
 *   токен = "r1." + base64url(JSON payload) + "." + base64url(HMAC-SHA256)
 *
 * Ключ выводится из BETTER_AUTH_SECRET с меткой назначения: им нельзя подписать
 * ничего, кроме этой ссылки, а утечка ссылки не раскрывает секрет сессий.
 * Payload привязан к родителю, ученику, школе и месяцу; срок — 7 дней.
 * При открытии доступ проверяется заново (родитель всё ещё привязан к ученику).
 */

const PURPOSE = "fastedu/shared-report/monthly/v1";
const TTL_MS = 7 * 24 * 3600_000;

export type SharedReportClaims = {
  /** purpose */
  p: "mr";
  /** parent user id */
  u: string;
  /** student user id */
  s: string;
  /** school id */
  sc: string;
  /** YYYY-MM */
  m: string;
  /** expires, unix seconds */
  e: number;
};

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error("BETTER_AUTH_SECRET не задан");
  return createHmac("sha256", secret).update(PURPOSE).digest();
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (body: string) => createHmac("sha256", key()).update(`r1.${body}`).digest();

export function signSharedReport(c: { parentId: string; studentId: string; schoolId: string; month: string }, now = Date.now()) {
  const claims: SharedReportClaims = { p: "mr", u: c.parentId, s: c.studentId, sc: c.schoolId, m: c.month, e: Math.floor((now + TTL_MS) / 1000) };
  const body = b64(JSON.stringify(claims));
  return `r1.${body}.${b64(sign(body))}`;
}

export function verifySharedReport(token: string, now = Date.now()): SharedReportClaims | null {
  if (typeof token !== "string" || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "r1") return null;
  const [, body, mac] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(body) || !/^[A-Za-z0-9_-]+$/.test(mac)) return null;

  const expected = sign(body);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  let c: SharedReportClaims;
  try {
    c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SharedReportClaims;
  } catch {
    return null;
  }
  if (c.p !== "mr" || typeof c.u !== "string" || typeof c.s !== "string" || typeof c.sc !== "string") return null;
  if (typeof c.m !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(c.m)) return null;
  if (typeof c.e !== "number" || c.e * 1000 < now) return null;
  return c;
}
