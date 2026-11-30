/**
 * Проверки учебной петли: прогноз, коробки Лейтнера, сравнение школ, вопросы для ленты.
 *   npx tsx src/features/learning/learning.test.ts
 * (без тестового фреймворка — node:assert)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { TestContent } from "@/content/tests/types";
import { benchmarkRow, benchmarkTable, isImproving, METRICS, type SchoolMetric } from "./benchmarks";
import { forecast, theilSen, validateTarget, weeksWord, WEEK_MS, type ScorePoint } from "./forecast";
import { nextBox } from "./leitner";
import { attemptQuestions, indexQuestions, toClientQuestion, wrongQuestionIds } from "./questions";

let n = 0;
const t = (name: string, fn: () => void) => {
  fn();
  n++;
  console.log(`✓ ${name}`);
};

const NOW = Date.parse("2026-11-26T12:00:00+05:00");
const wk = (w: number) => NOW - w * WEEK_MS;
const pts = (xs: [number, number][]): ScorePoint[] => xs.map(([w, s], i) => ({ at: wk(w), score: s, label: `работа ${i + 1}` }));
const ielts = (target: number, examDate?: string) => ({ exam: "ielts_academic" as const, target, examDate });

/* ── Прогноз ─────────────────────────────────────────────────────── */

t("нет работ → no_data", () => {
  assert.equal(forecast([], ielts(7), NOW).kind, "no_data");
});

t("1 работа → нужно ещё 2", () => {
  const f = forecast(pts([[1, 6]]), ielts(7), NOW);
  assert.equal(f.kind, "need_more");
  if (f.kind === "need_more") assert.equal(f.need, 2);
});

t("3 работы за неделю → рано считать темп", () => {
  const f = forecast(
    pts([
      [1, 5.5],
      [0.7, 6],
      [0.5, 6],
    ]),
    ielts(7),
    NOW,
  );
  assert.equal(f.kind, "short_span");
});

t("последние работы на уровне цели → reached", () => {
  const f = forecast(
    pts([
      [8, 6],
      [6, 7],
      [4, 7],
      [2, 7.5],
    ]),
    ielts(7),
    NOW,
  );
  assert.equal(f.kind, "reached");
});

t("ровный рост 0,1 в неделю → eta ≈ 10 недель, диапазон вокруг", () => {
  // 5.0 → 6.0 за 10 недель; цель 7.0 — ещё ~10 недель
  const f = forecast(
    pts([
      [10, 5],
      [8, 5.2],
      [6, 5.4],
      [4, 5.6],
      [2, 5.8],
      [0, 6],
    ]),
    ielts(7),
    NOW,
  );
  assert.equal(f.kind, "eta");
  if (f.kind === "eta") {
    assert.equal(f.weeksMid, 10);
    assert.ok(f.weeksLow <= 8, `low ${f.weeksLow}`);
    assert.ok(f.weeksHigh != null && f.weeksHigh >= 13, `high ${f.weeksHigh}`);
  }
});

t("один выброс не ломает тренд (Тейл — Сен)", () => {
  const ts = theilSen(
    pts([
      [10, 5],
      [8, 5.2],
      [6, 9],
      [4, 5.6],
      [2, 5.8],
      [0, 6],
    ]),
  )!;
  assert.ok(Math.abs(ts.slope - 0.1) < 0.03, `slope ${ts.slope}`);
});

t("нет роста → flat", () => {
  const f = forecast(
    pts([
      [10, 6],
      [8, 5.5],
      [6, 6],
      [4, 6],
      [2, 5.5],
      [0, 6],
    ]),
    ielts(7),
    NOW,
  );
  assert.equal(f.kind, "flat");
});

t("падающий балл: falling, уровень на последней работе, вниз не продлеваем", () => {
  const data = pts([
    [10, 6.5],
    [8, 6],
    [6, 5.5],
    [4, 5],
  ]);
  const f = forecast(data, ielts(7, "2027-03-01"), NOW);
  assert.equal(f.kind, "flat");
  if (f.kind === "flat") {
    assert.equal(f.falling, true);
    assert.ok(Math.abs(f.level - 5) < 0.01, `level ${f.level}`);
    assert.ok(f.byDate && f.byDate.projected >= f.level);
  }
});

t("дата экзамена: не успевает / успевает", () => {
  const data = pts([
    [10, 5],
    [8, 5.2],
    [6, 5.4],
    [4, 5.6],
    [2, 5.8],
    [0, 6],
  ]);
  const soon = forecast(data, ielts(7, "2026-12-24"), NOW); // 4 недели
  const late = forecast(data, ielts(7, "2027-06-01"), NOW); // ~27 недель
  assert.equal(soon.kind, "eta");
  assert.equal(late.kind, "eta");
  if (soon.kind === "eta") assert.equal(soon.byDate?.verdict, "late");
  if (late.kind === "eta") assert.equal(late.byDate?.verdict, "ok");
});

t("SAT: шкала и шаг", () => {
  assert.equal(validateTarget("sat", 1400), null);
  assert.ok(validateTarget("sat", 1405));
  assert.ok(validateTarget("sat", 1700));
  assert.equal(validateTarget("ielts_academic", 6.5), null);
  assert.ok(validateTarget("ielts_academic", 6.3));
});

t("склонение недель", () => {
  assert.equal(weeksWord(1), "1 неделя");
  assert.equal(weeksWord(3), "3 недели");
  assert.equal(weeksWord(11), "11 недель");
  assert.equal(weeksWord(22), "22 недели");
});

/* ── Лейтнер ─────────────────────────────────────────────────────── */

t("коробки 1 → 3 → 7 → 14 → 30 дней, затем освоено; ошибка → коробка 1", () => {
  const now = new Date(NOW);
  const days = (d: Date) => Math.round((d.getTime() - NOW) / 864e5);
  let b = nextBox(0, true, now);
  assert.deepEqual([b.box, days(b.dueAt)], [1, 1]);
  b = nextBox(1, true, now);
  assert.deepEqual([b.box, days(b.dueAt)], [2, 3]);
  b = nextBox(4, true, now);
  assert.deepEqual([b.box, days(b.dueAt)], [5, 30]);
  b = nextBox(5, true, now);
  assert.ok(b.masteredAt);
  b = nextBox(4, false, now);
  assert.deepEqual([b.box, days(b.dueAt), b.lastResult], [1, 1, "wrong"]);
});

/* ── Сравнение школ ──────────────────────────────────────────────── */

const att = METRICS.find((m) => m.key === "attendance")!;
const turn = METRICS.find((m) => m.key === "turnaround")!;
const sm = (id: string, value: number | null, n = 100, shares = true): SchoolMetric => ({ schoolId: id, value, n, shares });

t("меньше 3 других школ → медианы нет", () => {
  const r = benchmarkRow(att, "me", [sm("me", 80), sm("a", 70), sm("b", 90)]);
  assert.equal(r.median, null);
  assert.equal(r.verdict, null);
  assert.equal(r.own, 80);
});

t("своя школа не входит в медиану, неучастники и малые выборки — тоже", () => {
  const r = benchmarkRow(att, "me", [sm("me", 10), sm("a", 70), sm("b", 80), sm("c", 90), sm("d", 99, 100, false), sm("e", 1, 5)]);
  assert.equal(r.median, 80);
  assert.equal(r.schools, 3);
  assert.equal(r.verdict, "worse");
});

t("время проверки: меньше — лучше", () => {
  const r = benchmarkRow(turn, "me", [sm("me", 10, 10), sm("a", 30, 10), sm("b", 40, 10), sm("c", 50, 10)]);
  assert.equal(r.median, 40);
  assert.equal(r.verdict, "better");
});

t("таблица по всем показателям", () => {
  const rows = benchmarkTable("me", { attendance: [], homework: [], turnaround: [], improving: [] });
  assert.equal(rows.length, METRICS.length);
});

t("рост ученика — по самой длинной серии", () => {
  assert.equal(isImproving([[{ at: 1, score: 5 }]]), null);
  assert.equal(
    isImproving([
      [
        { at: 1, score: 5 },
        { at: 2, score: 6 },
      ],
    ]),
    true,
  );
  assert.equal(
    isImproving([
      [
        { at: 2, score: 6 },
        { at: 1, score: 6 },
        { at: 3, score: 5.5 },
      ],
    ]),
    false,
  );
});

/* ── Вопросы для ленты ───────────────────────────────────────────── */

const load = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src/content/tests", f), "utf8")).content as TestContent;

t("индекс вопросов IELTS: контекст, навык, без утечки ответа", () => {
  const c = load("ielts-academic-demo-1.json");
  const idx = indexQuestions(c);
  const r = idx.get("r1-q1")!;
  assert.equal(r.section, "reading");
  assert.ok(r.container?.text && r.instructions);
  assert.match(r.skillLabel, /Reading · True \/ False/);
  const cq = toClientQuestion(r.q);
  assert.equal(JSON.stringify(cq).includes("explain"), false);
  assert.equal("explain" in cq, false);
});

t("SAT: навык из skill, модуль 2 — только выданный", () => {
  const c = load("sat-demo-1.json");
  const idx = indexQuestions(c);
  assert.equal(idx.get("m1-q1")!.skillLabel, "Math · Linear equations");
  const qs = attemptQuestions(c, ["math"], {
    stages: [
      { key: "math.m1", module: "module1" },
      { key: "math.m2", module: "module2Easy" },
    ],
  });
  assert.deepEqual(
    qs.map((q) => q.id),
    ["m1-q1", "m1-q2", "m1-q3", "m1-q4", "m2e-q1", "m2e-q2", "m2e-q3", "m2e-q4"],
  );
  // Модуль 2 не выдан — его вопросов нет
  const only1 = attemptQuestions(c, ["math"], { stages: [{ key: "math.m1", module: "module1" }, { key: "math.m2" }] });
  assert.equal(only1.length, 4);
});

t("ошибки и пропуски попадают в ленту, верные — нет", () => {
  const c = load("sat-demo-1.json");
  const qs = attemptQuestions(c, ["math"], { stages: [{ key: "math.m1", module: "module1" }] });
  const wrong = wrongQuestionIds(qs, { "m1-q1": "B", "m1-q2": "7", "m1-q4": "0.5" });
  assert.deepEqual(wrong, ["m1-q2", "m1-q3"]);
});

t("ЕНТ: match_pairs и «один или несколько» — без числа верных в браузере, баллы по правилам раздела", () => {
  const c = load("ent-english-demo-1.json");
  const idx = indexQuestions(c);
  const mp = idx.get("em-1")!;
  assert.equal(mp.q.type, "match_pairs");
  assert.match(mp.skillLabel, /Vocabulary: meaning/);
  const cmp = toClientQuestion(mp.q);
  assert.ok(cmp.items && cmp.items.length >= 2);
  const any = toClientQuestion(idx.get("ex-1")!.q);
  assert.equal(any.anyNumber, true);
  assert.equal("pick" in any, false);
  assert.equal(JSON.stringify(any).includes("explain"), false);
  const qs = attemptQuestions(c, ["english"], { stages: [{ key: "english" }] });
  const wrong = wrongQuestionIds(qs, { "em-1": ["B", "A"], "ex-1": ["A", "C"] });
  assert.ok(!wrong.includes("em-1"));
  assert.ok(wrong.includes("ex-1")); // неполный ответ — в ленту
});

t("NUET: раздел — заголовок раздела, навык из skill", () => {
  const c = load("nuet-demo-1.json");
  const ctx = indexQuestions(c).get("nc-1")!;
  assert.equal(ctx.section, "ctps");
  assert.match(ctx.skillLabel, /Summarising the main conclusion/);
  assert.notEqual(ctx.sectionLabel, "ctps");
});

t("шкалы целей NUET (%) и ЕНТ (из 50)", () => {
  assert.equal(validateTarget("ent_english", 40), null);
  assert.ok(validateTarget("ent_english", 60));
  assert.equal(validateTarget("nuet", 75), null);
  assert.ok(validateTarget("nuet", 120));
});

console.log(`\n${n} проверок пройдено`);
