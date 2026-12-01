/**
 * Загружает тесты, доступные ТОЛЬКО ученикам одной школы (test.schoolId), вместе с картинками.
 * Нужен для материалов, которые нельзя класть в публичный репозиторий и на общую витрину
 * (например, официальные пробники College Board для внутренних занятий).
 *
 * Папка (вне репозитория):
 *   tests/<id>.json  — { id, exam, title, isDemo?, content }; картинки — "media:<имя файла>"
 *   media/<файл>     — webp/png/jpeg
 * Картинки кладутся в хранилище школы (s/<schoolId>/tests/<id>/…): их отдаёт /api/files
 * только участникам этой школы. Повторный запуск обновляет тест и картинки.
 *
 *   DATABASE_URL=… STORAGE_BACKEND=db npx tsx --conditions=react-server scripts/import-school-tests.ts <папка> <slug школы>
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { eq, like } from "drizzle-orm";
import type { TestContent } from "@/content/tests/types";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { fileUrl, putObject } from "@/lib/storage";
import { marksFor, scoreQuestion } from "@/features/mock/scoring";

const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };

type Doc = { id: string; exam: TestContent["exam"]; title: string; isDemo?: boolean; content: TestContent };

/** Все вопросы SAT-теста: ключ должен проходить собственную проверку. */
function checkSat(doc: Doc) {
  if (doc.content.exam !== "sat") return;
  const errors: string[] = [];
  for (const sec of [doc.content.rw, doc.content.math]) {
    for (const mod of [sec.module1, sec.module2Easy, sec.module2Hard]) {
      for (const q of mod.questions) {
        const a = q.explain.answer;
        const key = Array.isArray(a) ? a[0] : a;
        if (key === undefined || key === "") errors.push(`${mod.id}/${q.id}: нет ответа`);
        else if (scoreQuestion(q, key) !== marksFor(q)) errors.push(`${mod.id}/${q.id}: ключ «${key}» не проходит проверку`);
      }
    }
  }
  if (errors.length) throw new Error(`${doc.id}:\n  ${errors.join("\n  ")}`);
}

async function main() {
  const [dirArg, slug] = process.argv.slice(2);
  if (!dirArg || !slug) throw new Error("Использование: import-school-tests.ts <папка> <slug школы>");
  if (process.env.STORAGE_BACKEND !== "db" && !process.env.VERCEL) {
    console.warn("STORAGE_BACKEND не db: картинки лягут на локальный диск (для прода нужен STORAGE_BACKEND=db).");
  }
  const dir = path.resolve(dirArg);
  const sch = await db.query.school.findFirst({ where: eq(s.school.slug, slug) });
  if (!sch) throw new Error(`Школа «${slug}» не найдена`);

  const files = (await readdir(path.join(dir, "tests"))).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    const doc = JSON.parse(await readFile(path.join(dir, "tests", file), "utf8")) as Doc;
    if (`${doc.id}.json` !== file) throw new Error(`${file}: id должен совпадать с именем файла`);

    // Картинки: media:<имя> → /api/files/s/<schoolId>/tests/<id>/<имя>
    const prefix = `s/${sch.id}/tests/${doc.id}`;
    const names = new Set<string>();
    const raw = JSON.stringify(doc.content).replace(/"media:([\w.-]+)"/g, (_, name: string) => {
      names.add(name);
      return JSON.stringify(fileUrl(`${prefix}/${name}`));
    });
    doc.content = JSON.parse(raw) as TestContent;
    checkSat(doc);

    // Старые картинки этого теста — убрать (имена случайные, при пересборке меняются).
    await db.delete(s.storedObject).where(like(s.storedObject.key, `${prefix}/%`));
    let n = 0;
    for (const name of names) {
      const ext = name.split(".").pop()!.toLowerCase();
      const mime = MIME[ext];
      if (!mime) throw new Error(`${name}: тип не поддерживается`);
      await putObject(`${prefix}/${name}`, await readFile(path.join(dir, "media", name)), mime);
      if (++n % 100 === 0) process.stdout.write(`  ${doc.id}: картинок ${n}/${names.size}\r`);
    }

    await db
      .insert(s.test)
      .values({ id: doc.id, exam: doc.exam, title: doc.title, isDemo: doc.isDemo ?? false, schoolId: sch.id, content: doc.content })
      .onConflictDoUpdate({
        target: s.test.id,
        set: { exam: doc.exam, title: doc.title, isDemo: doc.isDemo ?? false, schoolId: sch.id, content: doc.content, published: true },
      });
    console.log(`ok  ${doc.id} — ${doc.title} · картинок ${names.size}`);
  }
  console.log(`Загружено тестов: ${files.length} (школа ${slug})`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
