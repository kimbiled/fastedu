import { getSession } from "@/lib/session";
import { getMembership } from "@/lib/tenant";
import { newKey, putObject, readBodyLimited, sniffAudio, UPLOAD_TYPES } from "@/lib/storage";
import { assertSpeakingOpen, MockError, saveSpeaking } from "@/features/mock/engine";

/**
 * Загрузка записи Speaking одной части.
 * POST /api/mock/attempts/<attemptId>/speaking?part=<partId>&duration=<сек>
 * Тело — аудио (audio/webm из MediaRecorder; Safari пишет audio/mp4).
 * Ответ сохраняется как answers[partId] = { audioKey, durationSec }.
 */
const MAX_BYTES = 15 * 1024 * 1024;
const TYPES: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a" };

export async function POST(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "Войдите заново" }, { status: 401 });

  const url = new URL(req.url);
  const partId = url.searchParams.get("part") ?? "";
  const durationSec = Math.max(0, Math.min(600, Math.round(Number(url.searchParams.get("duration")) || 0)));
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!TYPES[type]) return Response.json({ ok: false, error: "Неподдерживаемый формат аудио" }, { status: 415 });
  // Размер — до чтения тела: без Content-Length не принимаем (411), больше лимита — 413.
  const declared = req.headers.get("content-length");
  if (declared === null || !/^\d+$/.test(declared.trim()))
    return Response.json({ ok: false, error: "Не указан размер записи" }, { status: 411 });
  if (Number(declared) > MAX_BYTES) return Response.json({ ok: false, error: "Запись слишком большая" }, { status: 413 });

  try {
    const row = await assertSpeakingOpen(attemptId, session.user.id, partId);
    if (row.schoolId && !(await getMembership(row.schoolId, session.user.id)))
      return Response.json({ ok: false, error: "Нет доступа" }, { status: 403 });

    const body = await readBodyLimited(req, MAX_BYTES);
    if (!body.ok)
      return Response.json(
        { ok: false, error: body.status === 413 ? "Запись слишком большая" : "Пустая запись" },
        { status: body.status },
      );
    const data = body.data;
    if (!data.byteLength) return Response.json({ ok: false, error: "Пустая запись" }, { status: 400 });
    // Формат определяем по сигнатуре файла, а не по заголовку браузера.
    const real = sniffAudio(data);
    if (!real) return Response.json({ ok: false, error: "Неподдерживаемый формат аудио" }, { status: 415 });

    const audioKey = await putObject(newKey({ userId: session.user.id }, "speaking", real), data, UPLOAD_TYPES[real]);
    await saveSpeaking(attemptId, session.user.id, partId, { audioKey, durationSec });
    return Response.json({ ok: true, audioKey, durationSec });
  } catch (e) {
    if (e instanceof MockError) return Response.json({ ok: false, error: e.message }, { status: 409 });
    console.error("[mock] speaking upload", e);
    return Response.json({ ok: false, error: "Ошибка сервера" }, { status: 500 });
  }
}
