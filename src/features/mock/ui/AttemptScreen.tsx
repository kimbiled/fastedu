import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/app/ui";
import { getTheme } from "@/components/app/theme";
import { db } from "@/lib/db";
import { testAttempt } from "@/lib/db/schema";
import { attemptFor, type MockCtx } from "../access";
import { clientStage, isIelts, stageAnswerKeys, stageIntro, stageLabel, stageMinutes } from "../content";
import { getTest, readState, reconcile } from "../engine";
import { liveExaminerMode } from "@/features/ai/llm";
import { Player } from "./Player";
import { Results } from "./Results";
import { fmtDate, sectionsLabel } from "./format";

/**
 * Попытка: пока идёт — плеер экзамена (только текущий раздел, без разборов);
 * после сдачи — результаты и разбор.
 */
export async function AttemptScreen({ ctx, attemptId }: { ctx: MockCtx; attemptId: string }) {
  const access = await attemptFor(ctx, attemptId);
  let row = access.row;

  if (row.status === "in_progress") {
    await reconcile(row.id); // закрыть просроченный раздел, если ученик отсутствовал
    row = (await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, row.id) }))!;
  }
  const t = await getTest(row.testId);
  if (!t) notFound();

  if (row.status === "in_progress") {
    if (!access.own) {
      return (
        <div className="space-y-6">
          <PageHeader title={t.title} lede={`${access.studentName} проходит тест: ${sectionsLabel(row.sections)}. Начат ${fmtDate(row.startedAt)}.`} />
          <p className="text-small text-muted">Результаты появятся здесь после сдачи.</p>
          <Link href={ctx.base} className="text-small underline decoration-blue underline-offset-4">
            ← К пробным экзаменам
          </Link>
        </div>
      );
    }
    const state = readState(row);
    const st = state.stages[state.current];
    if (!st) notFound();
    const keys = new Set(stageAnswerKeys(t.content, st).keys());
    if (st.key === "speaking" && isIelts(t.content)) for (const p of t.content.speaking?.parts ?? []) keys.add(p.id);
    const all = row.answers as Record<string, unknown>;
    const answers = Object.fromEntries(Object.entries(all).filter(([k]) => keys.has(k)));
    const next = state.stages[state.current + 1];
    const flags = ((state as { flags?: Record<string, string[]> }).flags ?? {})[st.key] ?? [];
    const theme = await getTheme();
    // Живой экзаменатор — только в IELTS Speaking и только если включён на сервере.
    const liveMode = st.key === "speaking" && isIelts(t.content) ? liveExaminerMode() : null;
    return (
      <Player
        key={`${st.key}:${st.module ?? ""}`}
        attemptId={row.id}
        testTitle={t.title}
        candidate={access.studentName}
        stage={{
          key: st.key,
          label: stageLabel(t.content, st.key),
          index: state.current,
          total: state.stages.length,
          minutes: stageMinutes(t.content, st),
          deadline: st.deadline,
        }}
        serverNow={new Date().toISOString()}
        // Задания раздела уходят в браузер только после старта раздела на сервере.
        content={st.startedAt ? clientStage(t.content, st) : null}
        intro={stageIntro(t.content, st)}
        answers={answers}
        audioPlayed={state.audioPlayed ?? []}
        flags={flags}
        theme={theme}
        nextLabel={next ? stageLabel(t.content, next.key) : undefined}
        exitHref={ctx.base}
        speakingLive={liveMode ? { mode: liveMode } : undefined}
      />
    );
  }

  return <Results ctx={ctx} row={row} test={t} own={access.own} studentName={access.studentName} />;
}
