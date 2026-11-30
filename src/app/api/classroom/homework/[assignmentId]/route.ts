import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/lib/db";
import { submission } from "@/lib/db/schema";
import { AUDIO_EXT, contentTypeForName, newKey, putObject, readBodyLimited, sniffAudio, UPLOAD_TYPES } from "@/lib/storage";
import { requireSchoolAccess, slugFromHost } from "@/lib/tenant";
import { studentAssignment } from "@/features/classroom/access";
import { requestSubmissionDraft } from "@/features/grading";

/**
 * Сдача домашки файлом: запись Speaking (audio/webm) или файл.
 * Route handler, а не server action: у server actions лимит тела 1 МБ.
 * Школа — по поддомену (запасной вариант — поле slug при доступе через /s/<slug>).
 */
const MAX_AUDIO = 25 * 1024 * 1024;
const MAX_FILE = 20 * 1024 * 1024;
/** Запас на заголовки multipart поверх самого файла. */
const MAX_BODY = MAX_AUDIO + 64 * 1024;

const json = (status: number, body: Record<string, unknown>) => Response.json(body, { status });
const BODY_ERRORS = { 400: "Пустой запрос", 411: "Не указан размер запроса", 413: "Файл больше 25 МБ" } as const;

export async function POST(req: Request, { params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  // Доступ — до чтения тела, если школа известна по поддомену.
  const hostSlug = slugFromHost((await headers()).get("host"));
  const early = hostSlug ? await requireSchoolAccess(hostSlug, ["student"]) : null;

  // Размер проверяем до чтения тела: Content-Length обязателен, тело читается не дальше лимита.
  const body = await readBodyLimited(req, MAX_BODY);
  if (!body.ok) return json(body.status, { error: BODY_ERRORS[body.status] });
  const form = await new Response(body.data as BodyInit, { headers: { "content-type": req.headers.get("content-type") ?? "" } })
    .formData()
    .catch(() => null);
  if (!form) return json(400, { error: "Пустой запрос" });

  const slug = hostSlug ?? String(form.get("slug") ?? "");
  if (!slug) return json(400, { error: "Школа не определена" });
  const ctx = early ?? (await requireSchoolAccess(slug, ["student"]));

  const found = await studentAssignment(ctx, assignmentId);
  if (!found) return json(404, { error: "Задание не найдено" });
  const { kind } = found.assignment;
  if (kind !== "speaking" && kind !== "file") return json(400, { error: "Это задание сдаётся иначе" });

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return json(400, { error: "Файл не получен" });

  const prev = await db.query.submission.findFirst({
    where: and(eq(submission.assignmentId, assignmentId), eq(submission.studentId, ctx.user.id)),
  });
  if (prev && prev.status !== "submitted") return json(409, { error: "Работа уже на проверке — изменить её нельзя" });

  // Тип файла задаёт сервер (белый список по расширению/сигнатуре), Content-Type браузера не используем.
  const data = new Uint8Array(await file.arrayBuffer());
  let key: string;
  if (kind === "speaking") {
    if (file.size > MAX_AUDIO) return json(413, { error: "Запись больше 25 МБ" });
    const ext = sniffAudio(data);
    if (!ext) return json(400, { error: "Нужна аудиозапись" });
    key = await putObject(newKey({ userId: ctx.user.id }, "homework", ext), data, UPLOAD_TYPES[ext]);
  } else {
    if (file.size > MAX_FILE) return json(413, { error: "Файл больше 20 МБ" });
    const t = contentTypeForName(file.name);
    if (!t) return json(400, { error: "Такой тип файла не принимаем: PDF, Word, JPG, PNG или аудио" });
    if (AUDIO_EXT.has(t.ext) && !sniffAudio(data)) return json(400, { error: "Файл не похож на аудиозапись" });
    key = await putObject(newKey({ userId: ctx.user.id }, "homework", t.ext), data, t.contentType);
  }

  const values = kind === "speaking" ? { audioKey: key } : { fileKey: key };
  const [row] = await db
    .insert(submission)
    .values({ schoolId: ctx.school.id, assignmentId, studentId: ctx.user.id, status: "submitted", ...values })
    .onConflictDoUpdate({
      target: [submission.assignmentId, submission.studentId],
      set: { ...values, status: "submitted", submittedAt: new Date() },
    })
    .returning({ id: submission.id });

  if (kind === "speaking") {
    after(async () => {
      try {
        await requestSubmissionDraft(row.id);
      } catch (e) {
        console.error("[classroom] requestSubmissionDraft", e);
      }
    });
  }
  return json(200, { ok: true, submissionId: row.id });
}
