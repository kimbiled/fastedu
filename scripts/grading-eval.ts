/**
 * Слепая калибровка AI-проверки на работах, которые преподаватели оценили заранее.
 * Метрики те же, что на страницах «Точность AI-проверки» (src/features/grading/accuracy-metrics.ts):
 * доля итогов и критериев в пределах ±0.5, средняя разница по каждому критерию,
 * перекос (AI выше/ниже), n.
 *
 * Запуск:
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/grading-eval.ts essays.json
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/grading-eval.ts essays.csv --concurrency 4 --out results.json --lang ru
 *
 * Сравнение провайдеров на одних и тех же эссе (нужны оба ключа в .env.local):
 *   … scripts/grading-eval.ts essays.csv --provider openai    --out eval-openai.json
 *   … scripts/grading-eval.ts essays.csv --provider anthropic --out eval-anthropic.json
 * Модели — из env (OPENAI_GRADING_MODEL / GRADING_MODEL и т. д., см. .env.example) или флагом --model.
 *
 * ── ФОРМАТ ВХОДА ─────────────────────────────────────────────────────────
 * JSON — массив объектов:
 *   [{
 *     "id": "e001",                    // необязательно
 *     "task": "task2",                 // "task1" | "task2" (по умолчанию task2)
 *     "prompt": "Some people believe…",// текст задания
 *     "essay": "…",                    // текст ученика
 *     "humanBand": 6.5,                // итоговый балл преподавателя (обязательно)
 *     "human": { "TR": 6, "CC": 6.5, "LR": 6.5, "GRA": 6 }  // критерии — необязательно
 *   }, …]
 *   Ключ задания: TR для Task 2, TA для Task 1 (TR/TA взаимозаменяемы — сравниваются как одна строка).
 *
 * CSV — первая строка заголовок, разделитель «,» или «;» (как сохраняет Excel), поля
 * с запятыми/переносами — в двойных кавычках:
 *   id,task,prompt,essay,overall,TR,CC,LR,GRA
 *   e001,task2,"Some people believe…","My essay…",6.5,6,6.5,6.5,6
 *   Колонка итога: overall | humanBand | band. Колонка задания: TR | TA | task (любая).
 *   Пустые критерии допустимы — тогда сравнивается только итог.
 *
 * НИКАКИХ имён учеников в файле: в AI уходят только prompt и essay (закон РК о ПД, ст. 16).
 * Без ключа выбранного провайдера работает демо-заглушка — цифры тогда бессмысленны, скрипт предупредит.
 * Стоимость: ≈ 1 запрос к модели проверки на эссе (OpenAI gpt-6.2-sol ≈ $0.02–0.08 за эссе).
 *
 * Флаги: --provider openai|anthropic (по умолчанию как в AI_PROVIDER) · --model ID (переопределить
 * основную модель проверки) · --concurrency N (4) · --out results.json (построчные результаты) ·
 * --lang ru|kk (язык разбора, на баллы не влияет) · --min N (порог выборки, по умолчанию 30).
 */
import { readFile, writeFile } from "node:fs/promises";
import { aiProvider, modelFor } from "@/features/ai/llm";
import { gradeWriting } from "@/features/grading/engine";
import { computeAccuracy, fmtPct, fmtSigned, MIN_SAMPLE, type ScorePair } from "@/features/grading/accuracy-metrics";

type Item = { id?: string; task?: "task1" | "task2"; prompt: string; essay: string; humanBand: number; human?: Record<string, number> };
type Row = {
  id: string;
  human: number;
  ai: number | null;
  model: string;
  humanCriteria?: Record<string, number>;
  criteria?: Record<string, number>;
  error?: string;
};

function arg(name: string) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** Минимальный CSV-парсер: кавычки, "" внутри кавычек, переносы строк в полях. */
function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const num = (v: unknown) => {
  if (v == null || v === "") return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

function itemsFromCsv(text: string): Item[] {
  const [head, ...rows] = parseCsv(text);
  if (!head) return [];
  const h = head.map((x) => x.trim());
  const col = (...names: string[]) => names.map((n) => h.findIndex((x) => x.toLowerCase() === n.toLowerCase())).find((i) => i >= 0) ?? -1;
  const ci = { id: col("id"), task: col("task"), prompt: col("prompt"), essay: col("essay", "text"), overall: col("overall", "humanBand", "band") };
  if (ci.essay < 0 || ci.overall < 0) throw new Error("CSV: нужны колонки essay и overall (или humanBand)");
  const crit = ["TR", "TA", "CC", "LR", "GRA"].map((k) => [k, col(k)] as const).filter(([, i]) => i >= 0);
  return rows.map((r, n) => {
    const task = (r[ci.task] ?? "").trim() === "task1" ? "task1" : "task2";
    const human: Record<string, number> = {};
    for (const [k, i] of crit) {
      const v = num(r[i]);
      if (v != null) human[k] = v;
    }
    const band = num(r[ci.overall]);
    if (band == null) throw new Error(`CSV: строка ${n + 2} — нет итогового балла`);
    return {
      id: ci.id >= 0 ? r[ci.id]?.trim() || undefined : undefined,
      task,
      prompt: ci.prompt >= 0 ? (r[ci.prompt] ?? "") : "",
      essay: r[ci.essay] ?? "",
      humanBand: band,
      human: Object.keys(human).length ? human : undefined,
    };
  });
}

/** TR/TA — один критерий «задание»: приводим ключ человека к ключу задачи. */
function normalizeHuman(task: "task1" | "task2", c?: Record<string, number>) {
  if (!c) return {};
  const out: Record<string, number> = {};
  const key = task === "task1" ? "TA" : "TR";
  for (const [k, v] of Object.entries(c)) out[k === "TR" || k === "TA" ? key : k] = v;
  return out;
}

async function main() {
  const file = process.argv[2];
  if (!file || file.startsWith("--")) {
    console.error(
      "usage: scripts/grading-eval.ts essays.json|essays.csv [--provider openai|anthropic] [--model ID] [--concurrency 4] [--out results.json] [--lang ru|kk] [--min 30]",
    );
    process.exit(2);
  }
  const raw = await readFile(file, "utf8");
  const items: Item[] = file.toLowerCase().endsWith(".csv") ? itemsFromCsv(raw) : (JSON.parse(raw) as Item[]);
  // Провайдер и модель задаются через env до первого запроса (provider.ts читает env при каждом вызове).
  const provider = arg("--provider");
  if (provider) {
    if (provider !== "openai" && provider !== "anthropic") {
      console.error("--provider: openai | anthropic");
      process.exit(2);
    }
    process.env.AI_PROVIDER = provider;
  }
  const model = arg("--model");
  if (model) {
    if ((aiProvider() ?? provider) === "anthropic") process.env.GRADING_MODEL = model;
    else process.env.OPENAI_GRADING_MODEL = model;
  }
  const active = aiProvider();
  if (!active) console.warn(`⚠ Ключ провайдера${provider ? ` ${provider}` : ""} не задан — демо-режим, результаты не отражают качество AI.\n`);
  else console.log(`provider: ${active} · model: ${modelFor(active, "grading")} (повтор: ${modelFor(active, "gradingHard")})\n`);
  const lang = arg("--lang") === "kk" ? "kk" : "ru";
  const min = Number(arg("--min") ?? MIN_SAMPLE);

  const concurrency = Number(arg("--concurrency") ?? 4);
  const rows: Row[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      const it = items[i];
      const id = it.id ?? String(i + 1);
      const task = it.task ?? "task2";
      const humanCriteria = normalizeHuman(task, it.human);
      try {
        const r = await gradeWriting({ task, prompt: it.prompt, text: it.essay, lang });
        rows[i] = { id, human: it.humanBand, ai: r.body.overall, model: r.model, humanCriteria, criteria: r.body.criteria };
      } catch (e) {
        rows[i] = { id, human: it.humanBand, ai: null, model: "-", humanCriteria, error: e instanceof Error ? e.message : String(e) };
      }
      const r = rows[i];
      console.log(
        `${r.id.padEnd(10)} human ${r.human.toFixed(1)}  ai ${r.ai == null ? " err" : r.ai.toFixed(1)}  ${r.ai == null ? r.error : `Δ ${(r.ai - r.human).toFixed(1)}  ${JSON.stringify(r.criteria)}`}`,
      );
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));

  const ok = rows.filter((r) => r.ai != null) as (Row & { ai: number })[];
  const pairs: ScorePair[] = ok.map((r) => ({
    id: r.id,
    section: "writing",
    ai: { criteria: r.criteria ?? {}, overall: r.ai },
    human: { criteria: r.humanCriteria ?? {}, overall: r.human },
  }));
  const rep = computeAccuracy(pairs, min);
  const o = rep.overall;

  console.log("\n────────────────────────────────────────");
  console.log(`essays graded:        ${ok.length} / ${rows.length}${rows.length - ok.length ? ` (${rows.length - ok.length} errors)` : ""}`);
  if (!rep.enough) console.log(`⚠ n = ${rep.n} < ${min}: выборка мала, цифры ниже неустойчивы.`);
  console.log(`overall within ±0.5:  ${fmtPct(o.within05)}  (${Math.round(o.within05 * o.n)} of ${o.n})`);
  console.log(`overall exact:        ${fmtPct(o.exact)}`);
  console.log(`overall MAE:          ${o.mae.toFixed(2)}`);
  console.log(`overall bias (ai−h):  ${fmtSigned(o.bias)}   ai higher ${o.higher} · lower ${o.lower} · same ${o.same}`);
  if (rep.criteria.n) {
    console.log(`criteria within ±0.5: ${fmtPct(rep.criteria.within05)}  (${rep.criteria.n} criterion scores)`);
    console.log("\ncriterion   n    within±0.5  MAE    bias");
    for (const c of rep.perCriterion.filter((x) => x.n)) {
      console.log(`${c.label.padEnd(10)} ${String(c.n).padStart(3)}   ${fmtPct(c.within05).padStart(6)}     ${c.mae.toFixed(2)}   ${fmtSigned(c.bias)}`);
    }
  } else {
    console.log("criteria:             нет оценок преподавателя по критериям — сравнили только итог.");
  }
  console.log(`provider:             ${active ?? "demo"}`);
  console.log(`models:               ${[...new Set(ok.map((r) => r.model))].join(", ")}`);

  const out = arg("--out");
  if (out) {
    await writeFile(out, JSON.stringify({ provider: active ?? "demo", summary: rep, rows }, null, 2));
    console.log(`details → ${out}`);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
