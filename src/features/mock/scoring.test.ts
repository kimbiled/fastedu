/**
 * Проверки подсчёта баллов и демо-контента. Запуск:
 *   npx tsx src/features/mock/scoring.test.ts
 * (без тестового фреймворка — node:assert)
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { AnyQuestion, ExamSection, Question, TestContent } from "@/content/tests/types";
import { sectionsOf, stagesFor, stageAnyQuestions, clientStage, isSectioned, stageIntro } from "./content";
import {
  bandFromRaw,
  choiceLetter,
  ieltsBand,
  ieltsOverall,
  LISTENING_TABLE,
  marksFor,
  parseNumber,
  READING_ACADEMIC_TABLE,
  READING_GENERAL_TABLE,
  roundHalf,
  satRoute,
  satSectionScore,
  scoreQuestion,
  scoreQuestions,
  sectionedResult,
  resolveSectionQuestions,
  writingBand,
} from "./scoring";

let n = 0;
const test = (name: string, fn: () => void) => {
  fn();
  n++;
  console.log(`ok  ${name}`);
};
const q = <T extends Question["type"]>(type: T, extra: Record<string, unknown>, answer: string | string[]) =>
  ({ id: "x", number: 1, type, explain: { answer }, ...extra }) as unknown as Question;

test("gap_fill: варианты, регистр и пробелы", () => {
  const g = q("gap_fill", { prompt: "" }, ["Hive density", "density"]);
  assert.equal(scoreQuestion(g, "  hive   DENSITY "), 1);
  assert.equal(scoreQuestion(g, "density."), 1);
  assert.equal(scoreQuestion(g, "hives"), 0);
  assert.equal(scoreQuestion(g, ""), 0);
});

test("single_choice: буква или текст варианта", () => {
  const s = q("single_choice", { prompt: "", options: ["red", "green", "blue"] }, "B");
  assert.equal(scoreQuestion(s, "B"), 1);
  assert.equal(scoreQuestion(s, "b"), 1);
  assert.equal(scoreQuestion(s, "green"), 1);
  assert.equal(scoreQuestion(s, "A"), 0);
  assert.equal(choiceLetter(["red", "green"], "Z"), null);
  const byText = q("single_choice", { prompt: "", options: ["red", "green"] }, "green");
  assert.equal(scoreQuestion(byText, "B"), 1);
});

test("multi_choice: балл за каждую верную букву, не больше pick", () => {
  const m = q("multi_choice", { prompt: "", options: ["a", "b", "c", "d", "e"], pick: 2 }, ["A", "C"]);
  assert.equal(marksFor(m), 2);
  assert.equal(scoreQuestion(m, ["A", "C"]), 2);
  assert.equal(scoreQuestion(m, ["C", "B"]), 1);
  assert.equal(scoreQuestion(m, ["B", "D"]), 0);
  assert.equal(scoreQuestion(m, ["A", "A"]), 1);
});

test("TFNG / YNNG", () => {
  const t = q("true_false_ng", { statement: "" }, "NOT GIVEN");
  assert.equal(scoreQuestion(t, "not given"), 1);
  assert.equal(scoreQuestion(t, "NG"), 1);
  assert.equal(scoreQuestion(t, "FALSE"), 0);
  const y = q("yes_no_ng", { statement: "" }, "NO");
  assert.equal(scoreQuestion(y, "no"), 1);
  assert.equal(scoreQuestion(y, "NOT GIVEN"), 0);
});

test("numeric: дроби и десятичные", () => {
  const nq = q("numeric", { prompt: "" }, ["1/2"]);
  assert.equal(scoreQuestion(nq, "0.5"), 1);
  assert.equal(scoreQuestion(nq, ".5"), 1);
  assert.equal(scoreQuestion(nq, "2/4"), 1);
  assert.equal(scoreQuestion(nq, "0,5"), 1);
  assert.equal(scoreQuestion(nq, "0.51"), 0);
  assert.equal(parseNumber("1/0"), null);
  assert.equal(parseNumber("-3"), -3);
});

test("IELTS таблицы: границы", () => {
  assert.equal(bandFromRaw(40, LISTENING_TABLE), 9);
  assert.equal(bandFromRaw(30, LISTENING_TABLE), 7);
  assert.equal(bandFromRaw(29, LISTENING_TABLE), 6.5);
  assert.equal(bandFromRaw(23, LISTENING_TABLE), 6);
  assert.equal(bandFromRaw(30, READING_ACADEMIC_TABLE), 7);
  assert.equal(bandFromRaw(23, READING_ACADEMIC_TABLE), 6);
  assert.equal(bandFromRaw(34, READING_GENERAL_TABLE), 7);
  assert.equal(bandFromRaw(30, READING_GENERAL_TABLE), 6);
  assert.equal(bandFromRaw(0, READING_GENERAL_TABLE), 0);
  // таблицы убывают
  for (const t of [LISTENING_TABLE, READING_ACADEMIC_TABLE, READING_GENERAL_TABLE])
    for (let i = 1; i < t.length; i++) assert.ok(t[i][0] < t[i - 1][0] && t[i][1] < t[i - 1][1]);
});

test("IELTS: пропорциональный пересчёт демо-теста", () => {
  assert.deepEqual(ieltsBand("reading", "ielts_academic", 8, 10), { raw40: 32, estimated: true, band: 7 });
  assert.deepEqual(ieltsBand("reading", "ielts_general", 8, 10), { raw40: 32, estimated: true, band: 6.5 });
  assert.deepEqual(ieltsBand("listening", "ielts_academic", 30, 40), { raw40: 30, estimated: false, band: 7 });
});

test("Overall: округление до 0.5 по правилу IELTS", () => {
  assert.equal(roundHalf(6.25), 6.5);
  assert.equal(roundHalf(6.75), 7);
  assert.equal(roundHalf(6.125), 6);
  assert.equal(roundHalf(6.375), 6.5);
  assert.equal(ieltsOverall({ listening: 6.5, reading: 6.5, writing: 5, speaking: 7 }), 6.5); // 6.25 → 6.5
  assert.equal(ieltsOverall({ listening: 4, reading: 3.5, writing: 4, speaking: 4 }), 4); // 3.875 → 4
  assert.equal(ieltsOverall({ listening: 6, reading: 6 }), null);
  assert.equal(writingBand(6, 7), 6.5); // (6 + 2·7) / 3 = 6.67 → 6.5
});

test("SAT: маршрут и шкала", () => {
  assert.equal(satRoute(3, 4, 0.75), "hard");
  assert.equal(satRoute(2, 4, 0.75), "easy");
  assert.equal(satSectionScore("hard", { correct: 4, total: 4 }, { correct: 4, total: 4 }), 800);
  assert.equal(satSectionScore("easy", { correct: 0, total: 4 }, { correct: 0, total: 4 }), 200);
  assert.equal(satSectionScore("easy", { correct: 2, total: 4 }, { correct: 4, total: 4 }), 520);
  assert.equal(satSectionScore("hard", { correct: 3, total: 4 }, { correct: 0, total: 4 }), 490);
  // монотонность по верным ответам
  for (const route of ["easy", "hard"] as const) {
    let prev = 0;
    for (let c = 0; c <= 4; c++) {
      const s = satSectionScore(route, { correct: 4, total: 4 }, { correct: c, total: 4 });
      assert.ok(s >= prev && s % 10 === 0 && s >= 200 && s <= 800);
      prev = s;
    }
  }
});

test("демо-тесты: формат, разборы, ключи проходят проверку", () => {
  const dir = path.resolve("src/content/tests");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const doc = JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { id: string; title: string; content: TestContent };
    assert.equal(`${doc.id}.json`, f, "id совпадает с именем файла");
    const ids = new Set<string>();
    const stages = stagesFor(doc.content, sectionsOf(doc.content));
    const all: AnyQuestion[] = [];
    for (const st of stages) {
      if (st.key.endsWith(".m2")) {
        for (const m of ["module2Easy", "module2Hard"] as const) all.push(...stageAnyQuestions(doc.content, { ...st, module: m }));
      } else all.push(...stageAnyQuestions(doc.content, st));
      // в браузерную версию не попадают разборы
      const variants = st.key.endsWith(".m2") ? [{ ...st, module: "module2Hard" as const }] : [st];
      for (const v of variants) {
        const json = JSON.stringify(clientStage(doc.content, v));
        for (const bad of ['"explain"', '"videoUrl"', '"transcript"', '"difficulty"', '"answer"'])
          assert.ok(!json.includes(bad), `${f}:${st.key} утекает ${bad}`);
      }
    }
    for (const qq of all) {
      assert.ok(!ids.has(qq.id), `дубликат id ${qq.id}`);
      ids.add(qq.id);
      assert.ok(qq.explain?.answer !== undefined && qq.explain.answer !== "", `${qq.id}: нет ответа`);
      assert.ok(qq.explain.explanation, `${qq.id}: нет объяснения`);
      const key =
        Array.isArray(qq.explain.answer) && qq.type !== "multi_choice" && qq.type !== "match_pairs" ? qq.explain.answer[0] : qq.explain.answer;
      assert.equal(scoreQuestion(qq, key), marksFor(qq), `${qq.id}: ключ не проходит собственную проверку`);
    }
    if (isSectioned(doc.content)) {
      assert.ok(/демо/i.test(doc.title) && (doc as { isDemo?: boolean }).isDemo, `${f}: демо-тест помечен isDemo`);
      for (const sec of doc.content.sections) {
        assert.ok(/^[a-z][a-z0-9_]{0,31}$/.test(sec.id), `${f}: ключ раздела ${sec.id}`);
        assert.ok(sec.durationMin > 0, `${f}: ${sec.id} без времени`);
        for (const b of sec.blocks) for (const g of b.groups) for (const qq of g.questions) {
          assert.equal(qq.explain.videoUrl, "", `${qq.id}: пустой слот videoUrl для видеоразбора школы`);
          if ((qq as { anyNumber?: boolean }).anyNumber) {
            const cq = clientStage(doc.content, { key: sec.id }).kind === "exam" ? JSON.stringify(clientStage(doc.content, { key: sec.id })) : "";
            assert.ok(!cq.includes(`"pick"`), `${f}: «один или несколько» — число верных не уходит в браузер`);
          }
        }
        assert.equal(stageIntro(doc.content, { key: sec.id }).kind, "exam");
      }
    }
    if (doc.content.exam === "ielts_academic" || doc.content.exam === "ielts_general") {
      for (const t of doc.content.writing?.tasks ?? []) assert.ok(t.explain.answer && t.explain.explanation, t.id);
      for (const p of doc.content.speaking?.parts ?? []) assert.ok(p.explain.answer && p.explain.explanation, p.id);
    }
  }
});

/* ── Секционные экзамены (NUET, ЕНТ) ─────────────────────────── */

const ent = (extra: Record<string, unknown>, answer: string | string[]) =>
  ({ id: "e", number: 1, explain: { answer }, ...extra }) as unknown as AnyQuestion;

test("ЕНТ: несколько ответов — 2 балла, ошибка −1, не ниже 0", () => {
  const m = ent({ type: "multi_choice", prompt: "", options: ["a", "b", "c", "d", "e", "f"], pick: 3, anyNumber: true, points: 2, partial: "minus_error" }, ["A", "C", "E"]);
  assert.equal(marksFor(m), 2);
  assert.equal(scoreQuestion(m, ["A", "C", "E"]), 2);
  assert.equal(scoreQuestion(m, ["E", "A", "C"]), 2); // порядок не важен
  assert.equal(scoreQuestion(m, ["A", "C"]), 1); // пропущен один верный
  assert.equal(scoreQuestion(m, ["A", "C", "E", "B"]), 1); // один лишний
  assert.equal(scoreQuestion(m, ["A", "B"]), 0); // пропущено 2 + лишний 1
  assert.equal(scoreQuestion(m, ["A", "B", "C", "D", "E", "F"]), 0); // «отметить всё» не работает
  assert.equal(scoreQuestion(m, []), 0);
  assert.equal(scoreQuestion(m, ["Z"]), 0);
});

test("частичный балл: all_or_nothing и per_correct", () => {
  const all = ent({ type: "multi_choice", prompt: "", options: ["a", "b", "c", "d"], pick: 2, points: 2, partial: "all_or_nothing" }, ["A", "B"]);
  assert.equal(scoreQuestion(all, ["A", "B"]), 2);
  assert.equal(scoreQuestion(all, ["A"]), 0);
  const per = ent({ type: "multi_choice", prompt: "", options: ["a", "b", "c", "d"], pick: 2, partial: "per_correct" }, ["A", "B"]);
  assert.equal(scoreQuestion(per, ["A", "C"]), 1);
});

test("ЕНТ: соответствие — 2 пары, 2 / 1 / 0", () => {
  const mp = ent({ type: "match_pairs", prompt: "", items: ["x", "y"], options: ["a", "b", "c", "d"], points: 2, partial: "minus_error" }, ["C", "A"]);
  assert.equal(marksFor(mp), 2);
  assert.equal(scoreQuestion(mp, ["C", "A"]), 2);
  assert.equal(scoreQuestion(mp, ["c", "a"]), 2);
  assert.equal(scoreQuestion(mp, ["C", "B"]), 1);
  assert.equal(scoreQuestion(mp, ["C", ""]), 1);
  assert.equal(scoreQuestion(mp, ["A", "C"]), 0);
  assert.equal(scoreQuestion(mp, ["", ""]), 0);
  assert.equal(scoreQuestion(mp, "C"), 0); // не массив
  // без явных баллов: балл за пару
  const plain = ent({ type: "match_pairs", prompt: "", items: ["x", "y", "z"], options: ["a", "b", "c"] }, ["A", "B", "C"]);
  assert.equal(marksFor(plain), 3);
  assert.equal(scoreQuestion(plain, ["A", "B", "A"]), 2);
});

test("IELTS/SAT не изменились: single_choice 1 балл, multi_choice без partial — по-старому", () => {
  const s1 = q("single_choice", { prompt: "", options: ["a", "b"] }, "A");
  assert.equal(marksFor(s1), 1);
  assert.equal(scoreQuestion(s1, ["A"]), 0); // массив — не ответ на single_choice
  const m = q("multi_choice", { prompt: "", options: ["a", "b", "c", "d"], pick: 2 }, ["A", "B"]);
  assert.equal(scoreQuestion(m, ["A", "B", "C"]), 2); // считаем первые pick, лишний не штрафуется
});

test("раздел: правила раздела применяются к вопросам, итог и пересчёт к scaleMax", () => {
  const sec = {
    id: "english",
    title: "English",
    durationMin: 10,
    scaleMax: 50,
    scoring: { points: { multi_choice: 2, match_pairs: 2 }, partial: "minus_error" },
    blocks: [
      {
        id: "b",
        groups: [
          {
            id: "g",
            instructions: "",
            questions: [
              { id: "s1", number: 1, type: "single_choice", prompt: "", options: ["a", "b", "c", "d"], explain: { answer: "A" } },
              { id: "m1", number: 2, type: "multi_choice", prompt: "", options: ["a", "b", "c", "d"], pick: 2, anyNumber: true, explain: { answer: ["A", "B"] } },
              { id: "p1", number: 3, type: "match_pairs", prompt: "", items: ["x", "y"], options: ["a", "b", "c", "d"], explain: { answer: ["B", "A"] } },
              { id: "o1", number: 4, type: "single_choice", prompt: "", options: ["a", "b"], points: 3, explain: { answer: "B" } },
            ],
          },
        ],
      },
    ],
  } as unknown as ExamSection;
  const qs = resolveSectionQuestions(sec);
  assert.deepEqual(qs.map((x) => marksFor(x)), [1, 2, 2, 3]); // o1: свой points важнее раздела
  assert.equal(qs[0].partial, undefined); // partial только для multi/match
  assert.equal(qs[1].partial, "minus_error");
  const r = sectionedResult(sec, { s1: "A", m1: ["A"], p1: ["B", "A"], o1: "A" });
  assert.deepEqual(
    { correct: r.correct, total: r.total, right: r.right, count: r.count, percent: r.percent, scaled: r.scaled, estimated: r.estimated },
    { correct: 4, total: 8, right: 2, count: 4, percent: 50, scaled: 25, estimated: true },
  );
  assert.equal(scoreQuestions(qs, {}).correct, 0);
  // NUET: без scaleMax — никакого пересчёта
  const nuet = sectionedResult({ ...sec, scaleMax: undefined }, { s1: "A" });
  assert.equal(nuet.scaled, undefined);
  assert.equal(nuet.scaleMax, undefined);
});

console.log(`\n${n} проверок пройдено`);
