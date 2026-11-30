import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getSchoolBySlug, slugFromHost } from "@/lib/tenant";
import { currentMonth, renderMonthlyReport } from "@/features/reports/monthly-report";
import { pdfResponse } from "@/features/reports/pdf";

/**
 * Ежемесячный PDF-отчёт ученика для родителя: GET /api/reports/student/<id>?month=YYYY-MM
 * Школа берётся из поддомена (Host). Доступ: сотрудники школы, сам ученик, привязанный родитель.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  const slug = slugFromHost(req.headers.get("host"));
  const school = slug ? await getSchoolBySlug(slug) : undefined;
  if (!school) return new Response("Report is available on the school subdomain", { status: 404 });

  const month = req.nextUrl.searchParams.get("month") ?? currentMonth();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new Response("month must be YYYY-MM", { status: 400 });

  const session = await getSession();
  const res = await renderMonthlyReport({ school, studentId, month, viewerId: session?.user.id ?? null });
  if (res.status !== 200) return new Response(STATUS_TEXT[res.status], { status: res.status });
  return pdfResponse(res.pdf, res.filename);
}

const STATUS_TEXT = { 401: "Unauthorized", 403: "Forbidden", 404: "Not found" } as const;
