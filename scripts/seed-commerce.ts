/**
 * Демо-данные витрины и живого Speaking для школы fast (идемпотентно):
 *  - три предложения на витрине (цены — гипотезы из src/content/platform.ts, TODO(founder));
 *  - свободные 15-минутные слоты преподавателя teacher@fast.test на ближайшие дни.
 * Продажи и оценки НЕ создаются: их дают только настоящие покупки и сессии.
 *
 * Запуск: npx tsx --env-file=.env.local --conditions=react-server scripts/seed-commerce.ts
 */
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { addDays, fromLocal, localParts } from "@/features/classroom/time";

/** TODO(founder): цены — гипотезы (studentPrices в src/content/platform.ts). */
const OFFERS = [
  {
    testId: "ielts-academic-demo-1",
    title: "Полный пробный Academic с AI-разбором",
    description: "Listening, Reading, Writing и Speaking за один заход, с таймером по разделам. Разбор Writing и Speaking — сразу после сдачи.",
    priceKzt: 4990,
    includesExaminer: false,
  },
  {
    testId: "ielts-academic-demo-1",
    title: "Полный пробный Academic + живой Speaking",
    description: "Тот же пробник и 15 минут Speaking по видео с преподавателем школы: оценка по четырём критериям и комментарий.",
    priceKzt: 14990,
    includesExaminer: true,
  },
  {
    testId: "sat-demo-1",
    title: "Адаптивный пробный Digital",
    description: "Два раздела по два модуля; второй модуль подстраивается под результат первого.",
    priceKzt: 2990,
    includesExaminer: false,
  },
];

async function main() {
  const school = await db.query.school.findFirst({ where: eq(s.school.slug, "fast") });
  if (!school) throw new Error("Нет школы fast — сначала npm run db:seed");

  for (const o of OFFERS) {
    const t = await db.query.test.findFirst({ where: eq(s.test.id, o.testId), columns: { id: true } });
    if (!t) {
      console.warn(`Тест ${o.testId} не найден — предложение «${o.title}» пропущено`);
      continue;
    }
    const exists = await db.query.mockOffer.findFirst({
      where: and(eq(s.mockOffer.schoolId, school.id), eq(s.mockOffer.title, o.title)),
      columns: { id: true },
    });
    if (!exists) await db.insert(s.mockOffer).values({ ...o, schoolId: school.id });
  }

  const teacher = await db.query.user.findFirst({ where: eq(s.user.email, "teacher@fast.test"), columns: { id: true } });
  if (teacher) {
    const future = await db.query.examinerSlot.findFirst({
      where: and(eq(s.examinerSlot.examinerId, teacher.id), gt(s.examinerSlot.startsAt, new Date())),
      columns: { id: true },
    });
    if (!future) {
      const rows: (typeof s.examinerSlot.$inferInsert)[] = [];
      for (let d = 1; d <= 3; d++) {
        const p = localParts(addDays(new Date(), d));
        for (const [hh, mm] of [[18, 0], [18, 30], [19, 0]] as const) {
          rows.push({
            schoolId: school.id,
            examinerId: teacher.id,
            startsAt: fromLocal(p.y, p.m, p.d, hh, mm),
            durationMin: 15,
            // Демо-ссылка: преподаватель заменит на свою комнату Zoom/Meet.
            meetingUrl: "https://example.com/meet/fast-demo",
          });
        }
      }
      await db.insert(s.examinerSlot).values(rows);
    }
  }
  console.log("seed-commerce: готово");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
