import { getSession } from "@/lib/session";
import { renderAttemptReport } from "@/features/reports/attempt-report";
import { pdfResponse } from "@/features/reports/pdf";

/**
 * PDF-отчёт по одной попытке пробного экзамена.
 * Доступ: владелец попытки; owner/admin/teacher школы попытки; родитель, привязанный к ученику.
 * Черновики AI-оценок видят только сотрудники.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const session = await getSession();
  const res = await renderAttemptReport(attemptId, session?.user.id ?? null);
  if (res.status !== 200) return new Response(STATUS_TEXT[res.status], { status: res.status });
  return pdfResponse(res.pdf, res.filename);
}

const STATUS_TEXT = { 401: "Unauthorized", 403: "Forbidden", 404: "Not found" } as const;
