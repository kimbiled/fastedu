import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { school } from "@/lib/db/schema";
import { renderMonthlyReport } from "@/features/reports/monthly-report";
import { verifySharedReport } from "@/features/digest/token";

/**
 * Месячный PDF-отчёт по ссылке из WhatsApp-сообщения родителю: GET /api/reports/shared/<token>
 *
 * Без входа в кабинет: токен подписан (HMAC), одноцелевой и истекает через 7 дней
 * (src/features/digest/token.ts). Права проверяются заново при каждом открытии —
 * renderMonthlyReport смотрит от имени родителя из токена (canViewStudent):
 * если связь родитель–ученик удалена, ссылка перестаёт работать.
 */
const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "sandbox; default-src 'none'",
  "X-Robots-Tag": "noindex",
};

const gone = (status: number, text: string) =>
  new Response(text, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const claims = verifySharedReport(decodeURIComponent(token));
  // Одинаковый ответ на подделку и на истёкший срок — не подсказываем, что именно не так.
  if (!claims) return gone(404, "Ссылка недействительна или устарела. Отчёт доступен в кабинете школы.");

  const sch = await db.query.school.findFirst({ where: eq(school.id, claims.sc) });
  if (!sch) return gone(404, "Ссылка недействительна или устарела. Отчёт доступен в кабинете школы.");

  const res = await renderMonthlyReport({ school: sch, studentId: claims.s, month: claims.m, viewerId: claims.u });
  if (res.status !== 200) return gone(404, "Ссылка недействительна или устарела. Отчёт доступен в кабинете школы.");

  const name = res.filename.replace(/[^\w.-]/g, "_");
  return new Response(new Uint8Array(res.pdf), {
    headers: { ...HEADERS, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"` },
  });
}
