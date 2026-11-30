/**
 * Загружает в базу только тесты NUET и английского ЕНТ (или указанные файлы),
 * не трогая школу, аккаунты и остальные данные. Идемпотентен: повторный запуск
 * обновляет название и содержимое (upsert по id).
 *
 *   npx tsx --env-file=.env.local --conditions=react-server scripts/seed-exams.ts
 *   npx tsx --env-file=.env.local --conditions=react-server scripts/seed-exams.ts src/content/tests/nuet-pilot-1.json
 *
 * Перед записью файл проверяется: формат, у каждого задания ответ, объяснение и слот videoUrl,
 * ключ проходит собственную проверку. Полный посев (npm run db:seed) тоже грузит эти файлы.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { SectionedContent } from "@/content/tests/types";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { marksFor, resolveSectionQuestions, scoreQuestion } from "@/features/mock/scoring";

type Doc = { id: string; title: string; isDemo?: boolean; content: SectionedContent };

function check(file: string, doc: Doc) {
  const errors: string[] = [];
  if (!doc.id || `${doc.id}.json` !== path.basename(file)) errors.push("id должен совпадать с именем файла");
  if (!doc.title) errors.push("нет title");
  if (doc.content?.exam !== "nuet" && doc.content?.exam !== "ent_english") errors.push(`exam должен быть "nuet" или "ent_english"`);
  const ids = new Set<string>();
  for (const sec of doc.content?.sections ?? []) {
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(sec.id)) errors.push(`ключ раздела "${sec.id}": только a-z, 0-9, _`);
    if (!(sec.durationMin > 0)) errors.push(`${sec.id}: durationMin`);
    for (const q of resolveSectionQuestions(sec)) {
      if (ids.has(q.id)) errors.push(`дубликат id ${q.id}`);
      ids.add(q.id);
      if (q.explain?.answer === undefined || q.explain.answer === "") errors.push(`${q.id}: нет ответа`);
      if (!q.explain?.explanation) errors.push(`${q.id}: нет объяснения`);
      const key = Array.isArray(q.explain?.answer) && q.type !== "multi_choice" && q.type !== "match_pairs" ? q.explain.answer[0] : q.explain?.answer;
      if (scoreQuestion(q, key) !== marksFor(q)) errors.push(`${q.id}: ключ не проходит проверку`);
    }
  }
  if (!doc.content?.sections?.length) errors.push("нет разделов");
  if (errors.length) throw new Error(`${file}:\n  ${errors.join("\n  ")}`);
}

async function main() {
  const dir = path.resolve("src/content/tests");
  const args = process.argv.slice(2);
  const files = args.length
    ? args.map((f) => path.resolve(f))
    : (await readdir(dir)).filter((f) => /^(nuet|ent)-.*\.json$/.test(f)).map((f) => path.join(dir, f));
  for (const file of files) {
    const doc = JSON.parse(await readFile(file, "utf8")) as Doc;
    check(file, doc);
    await db
      .insert(s.test)
      .values({ id: doc.id, exam: doc.content.exam, title: doc.title, isDemo: doc.isDemo ?? false, content: doc.content })
      .onConflictDoUpdate({ target: s.test.id, set: { title: doc.title, content: doc.content, isDemo: doc.isDemo ?? false } });
    console.log(`ok  ${doc.id} — ${doc.title}`);
  }
  console.log(`Загружено тестов: ${files.length}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
