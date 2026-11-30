/**
 * ДЕМО-ДАННЫЕ учебной петли (цель и прогноз, лента ошибок) — только для разработки.
 *
 * Для student@fast.test:
 *   — в школе fast: три сданных пробника Listening + Reading (демо-тест) за 7, 4 и 1 неделю
 *     назад; часть ответов неверная или пустая — из них лента соберёт карточки;
 *   — в B2C-тренажёре: один сданный SAT Math (модуль 1 + лёгкий модуль 2);
 *   — цель: IELTS Academic 7.0, экзамен через ~20 недель.
 * Баллы не выдуманы: считаются из ответов теми же функциями, что в движке пробников.
 * Попытки помечены state.seed = "learning".
 *
 * Идемпотентен: удаляет свои прошлые попытки (и карточки повторения из них), создаёт заново.
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-learning.ts
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import type { IeltsContent, SatContent } from "@/content/tests/types";
import { stageQuestions } from "@/features/mock/content";
import { ieltsBand, satRoute, satSectionScore, scoreQuestions } from "@/features/mock/scoring";
import type { AttemptState, StageState } from "@/features/mock/types";

const DAY = 864e5;
const SEED = "learning";

async function main() {
  const student = await db.query.user.findFirst({ where: eq(s.user.email, "student@fast.test") });
  const school = await db.query.school.findFirst({ where: eq(s.school.slug, "fast") });
  const ieltsTest = await db.query.test.findFirst({ where: eq(s.test.id, "ielts-academic-demo-1") });
  const satTest = await db.query.test.findFirst({ where: eq(s.test.id, "sat-demo-1") });
  if (!student || !school || !ieltsTest || !satTest) throw new Error("Нет демо-данных: сначала npm run db:seed");

  // Чистка прошлого запуска
  const old = await db
    .select({ id: s.testAttempt.id })
    .from(s.testAttempt)
    .where(and(eq(s.testAttempt.userId, student.id), sql`${s.testAttempt.state}->>'seed' = ${SEED}`));
  if (old.length) {
    const ids = old.map((o) => o.id);
    await db.delete(s.reviewItem).where(and(eq(s.reviewItem.userId, student.id), inArray(s.reviewItem.sourceAttemptId, ids)));
    await db.delete(s.testAttempt).where(inArray(s.testAttempt.id, ids));
  }

  const now = Date.now();
  const ic = ieltsTest.content as IeltsContent;

  // Ответы по неделям: ошибок становится меньше — как у ученика, который занимается.
  const runs: { weeksAgo: number; answers: Record<string, unknown> }[] = [
    {
      weeksAgo: 7,
      answers: {
        "l1-q1": "chess", "l1-q2": "80", "l1-q3": "Thursday", "l1-q4": "Okafor", "l1-q5": "B", "l1-q6": "B", "l1-q7": ["A", "B"], "l1-q9": "C",
        "r1-q1": "TRUE", "r1-q2": "NOT GIVEN", "r1-q3": "FALSE", "r1-q4": "YES", "r1-q6": "together", "r1-q8": "B", "r1-q9": "B", "r1-q10": "A",
      },
    },
    {
      weeksAgo: 4,
      answers: {
        "l1-q1": "chess", "l1-q2": "18", "l1-q3": "Thursday", "l1-q4": "Okafor", "l1-q5": "A", "l1-q6": "B", "l1-q7": ["A", "C"], "l1-q9": "A", "l1-q10": "C",
        "r1-q1": "TRUE", "r1-q2": "FALSE", "r1-q3": "FALSE", "r1-q4": "NO", "r1-q5": "NO", "r1-q6": "alone", "r1-q8": "B", "r1-q9": "B", "r1-q10": "B",
      },
    },
    {
      weeksAgo: 1,
      answers: {
        "l1-q1": "chess", "l1-q2": "18", "l1-q3": "Tuesday", "l1-q4": "Okafor", "l1-q5": "A", "l1-q6": "B", "l1-q7": ["A", "C"], "l1-q9": "A", "l1-q10": "B",
        "r1-q1": "TRUE", "r1-q2": "FALSE", "r1-q3": "NOT GIVEN", "r1-q4": "NO", "r1-q5": "NO", "r1-q6": "alone", "r1-q7": "density", "r1-q8": "B", "r1-q9": "A", "r1-q10": "A",
      },
    },
  ];

  for (const r of runs) {
    const start = now - r.weeksAgo * 7 * DAY;
    const stages: StageState[] = [
      { key: "listening", startedAt: iso(start), deadline: iso(start + 32 * 60_000), endedAt: iso(start + 30 * 60_000) },
      { key: "reading", startedAt: iso(start + 31 * 60_000), deadline: iso(start + 91 * 60_000), endedAt: iso(start + 85 * 60_000) },
    ];
    const lq = stageQuestions(ic, stages[0]);
    const rq = stageQuestions(ic, stages[1]);
    const l = scoreQuestions(lq, r.answers);
    const rd = scoreQuestions(rq, r.answers);
    const lb = ieltsBand("listening", ic.exam, l.correct, l.total);
    const rb = ieltsBand("reading", ic.exam, rd.correct, rd.total);
    const state: AttemptState & { seed: string } = {
      v: 1,
      stages,
      current: 2,
      seed: SEED,
      results: {
        listening: { ...l, raw40: lb.raw40, band: lb.band, estimated: lb.estimated },
        reading: { ...rd, raw40: rb.raw40, band: rb.band, estimated: rb.estimated },
      },
    };
    await db.insert(s.testAttempt).values({
      testId: ieltsTest.id,
      userId: student.id,
      schoolId: school.id,
      sections: ["listening", "reading"],
      status: "graded",
      answers: r.answers,
      state,
      scores: { listening: lb.band, reading: rb.band },
      startedAt: new Date(start),
      submittedAt: new Date(start + 85 * 60_000),
    });
    console.log(`IELTS L+R ${r.weeksAgo} нед. назад: Listening ${l.correct}/${l.total} → ${lb.band}, Reading ${rd.correct}/${rd.total} → ${rb.band}`);
  }

  // B2C: SAT Math
  const sc = satTest.content as SatContent;
  const satAnswers: Record<string, unknown> = { "m1-q1": "B", "m1-q2": "6", "m1-q3": "A", "m1-q4": "0.5", "m2e-q1": "B", "m2e-q2": "12", "m2e-q4": "36" };
  const start = now - 5 * DAY;
  const m1 = scoreQuestions(sc.math.module1.questions, satAnswers);
  const route = satRoute(m1.correct, m1.total, sc.math.hardThreshold);
  const m2mod = route === "hard" ? "module2Hard" : "module2Easy";
  const m2 = scoreQuestions(sc.math[m2mod].questions, satAnswers);
  const scaled = satSectionScore(route, m1, m2);
  await db.insert(s.testAttempt).values({
    testId: satTest.id,
    userId: student.id,
    schoolId: null,
    sections: ["math"],
    status: "graded",
    answers: satAnswers,
    state: {
      v: 1,
      seed: SEED,
      current: 2,
      stages: [
        { key: "math.m1", module: "module1", startedAt: iso(start), endedAt: iso(start + 30 * 60_000) },
        { key: "math.m2", module: m2mod, startedAt: iso(start + 31 * 60_000), endedAt: iso(start + 60 * 60_000) },
      ],
      results: { math: { correct: m1.correct + m2.correct, total: m1.total + m2.total, scaled, route, m1, m2 } },
    },
    scores: { math: scaled },
    startedAt: new Date(start),
    submittedAt: new Date(start + 60 * 60_000),
  });
  console.log(`B2C SAT Math: модуль 1 ${m1.correct}/${m1.total}, маршрут ${route}, модуль 2 ${m2.correct}/${m2.total} → ${scaled}`);

  const examDate = new Date(now + 20 * 7 * DAY + 5 * 3600_000).toISOString().slice(0, 10);
  await db
    .insert(s.studentGoal)
    .values({ userId: student.id, exam: "ielts_academic", target: 7, examDate })
    .onConflictDoUpdate({ target: s.studentGoal.userId, set: { exam: "ielts_academic", target: 7, examDate, updatedAt: new Date() } });
  console.log(`Цель student@: IELTS Academic 7.0, экзамен ${examDate}`);
  process.exit(0);
}

const iso = (t: number) => new Date(t).toISOString();

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
