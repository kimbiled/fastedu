import { getSession } from "@/lib/session";
import { appendTranscript, endLive, LiveError, NOT_CONFIGURED, startLive, sweepExpired } from "@/features/mock/live/server";
import { liveExaminerMode } from "@/features/ai/llm";

/**
 * Живой AI-экзаменатор Speaking (OpenAI Realtime через WebRTC).
 *
 *   POST   /api/mock/attempts/<id>/live   тело — SDP-предложение браузера (application/sdp)
 *          → { ok, mode: "real", sdp, deadline } — SDP-ответ OpenAI; ключ и токены в браузер не уходят.
 *          → { ok, mode: "fake", deadline }    — демо-сценарий (REALTIME_FAKE=1, только вне прода).
 *          503 «Живой экзаменатор не подключён» — нет OPENAI_API_KEY или REALTIME_ENABLED≠1.
 *   PUT    … тело JSON { lines: [{ part, role, text, at }] } — реплики разговора в attempt.state.live
 *   DELETE …?reason=… — завершить звонок (сервер кладёт трубку в OpenAI)
 *
 * Проверки как у загрузки записи Speaking: вход, своя попытка, членство в школе, раздел открыт;
 * плюс согласие cross_border_ai (и родителя для младше 18) и дневной лимит сессий.
 */

const MAX_SDP = 20_000;

const fail = (e: unknown) => {
  if (e instanceof LiveError) return Response.json({ ok: false, error: e.message }, { status: e.status });
  console.error("[live]", e);
  return Response.json({ ok: false, error: "Ошибка сервера" }, { status: 500 });
};

export async function POST(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const mode = liveExaminerMode();
  if (!mode) return Response.json({ ok: false, error: NOT_CONFIGURED }, { status: 503 });
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "Войдите заново" }, { status: 401 });

  let sdp: string | null = null;
  if (mode === "real") {
    const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== "application/sdp") return Response.json({ ok: false, error: "Ожидается application/sdp" }, { status: 415 });
    const len = Number(req.headers.get("content-length") ?? "0");
    if (len > MAX_SDP) return Response.json({ ok: false, error: "Слишком большой запрос" }, { status: 413 });
    sdp = (await req.text()).slice(0, MAX_SDP + 1);
    if (sdp.length > MAX_SDP) return Response.json({ ok: false, error: "Слишком большой запрос" }, { status: 413 });
  }
  try {
    await sweepExpired(attemptId).catch(() => {});
    const r = await startLive(attemptId, session.user.id, sdp);
    return Response.json({ ok: true, ...r, serverNow: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "Войдите заново" }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? "0") > 300_000) return Response.json({ ok: false, error: "Слишком большой запрос" }, { status: 413 });
  try {
    const body = (await req.json().catch(() => null)) as { lines?: unknown } | null;
    await appendTranscript(attemptId, session.user.id, body?.lines);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "Войдите заново" }, { status: 401 });
  const reason = (new URL(req.url).searchParams.get("reason") ?? "student").replace(/[^a-z_]/g, "").slice(0, 40) || "student";
  try {
    await endLive(attemptId, session.user.id, reason);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
