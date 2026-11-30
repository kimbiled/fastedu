/**
 * СИНТЕТИЧЕСКИЕ ШКОЛЫ для проверки анонимного сравнения (только разработка).
 *
 * В деве на платформе одна школа, а сравнение показывается от 3 других школ.
 * Скрипт создаёт 3 школы bench-demo-1…3 (участвуют в сравнении) с учениками,
 * уроками, посещаемостью, домашкой и опубликованными проверками за последний месяц,
 * чтобы на дашборде владельца fast появилась медиана. Числа — заданные
 * тестовые профили, а не данные реальных школ.
 *
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-benchmarks.ts          # создать заново
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-benchmarks.ts --clean  # только удалить
 */
import { inArray, like } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";

const DAY = 864e5;
const HOUR = 3600_000;
const PROFILES = [
  { attend: 0.6, submit: 0.5, hours: 60, improve: 1 },
  { attend: 0.8, submit: 0.8, hours: 30, improve: 2 },
  { attend: 0.9, submit: 0.9, hours: 12, improve: 3 },
];

async function clean() {
  const schools = await db.select({ id: s.school.id }).from(s.school).where(like(s.school.slug, "bench-demo-%"));
  if (schools.length) await db.delete(s.school).where(inArray(s.school.id, schools.map((x) => x.id)));
  await db.delete(s.user).where(like(s.user.email, "%@bench-demo.invalid"));
  console.log(`Удалено синтетических школ: ${schools.length}`);
}

async function main() {
  await clean();
  if (process.argv.includes("--clean")) process.exit(0);
  const now = Date.now();
  for (const [i, p] of PROFILES.entries()) {
    const [sch] = await db
      .insert(s.school)
      .values({ slug: `bench-demo-${i + 1}`, name: `Синтетическая школа ${i + 1}`, shareBenchmarks: true })
      .returning();
    const students = await db
      .insert(s.user)
      .values(Array.from({ length: 4 }, (_, j) => ({ id: `bench-${i}-${j}`, name: `Ученик ${j + 1}`, email: `s${i}-${j}@bench-demo.invalid` })))
      .returning();
    await db.insert(s.membership).values(students.map((u) => ({ schoolId: sch.id, userId: u.id, role: "student" as const })));
    const [g] = await db.insert(s.group).values({ schoolId: sch.id, name: "Группа", program: "ielts" }).returning();
    await db.insert(s.groupMember).values(students.map((u) => ({ groupId: g.id, studentId: u.id, joinedAt: new Date(now - 60 * DAY) })));

    // 6 уроков за 3 недели, у каждого ученика — доля посещений по профилю
    for (let l = 0; l < 6; l++) {
      const [les] = await db.insert(s.lesson).values({ schoolId: sch.id, groupId: g.id, startsAt: new Date(now - (20 - l * 3) * DAY) }).returning();
      await db.insert(s.attendance).values(
        students.map((u, j) => ({ lessonId: les.id, studentId: u.id, status: ((l * 4 + j) % 10) / 10 < p.attend ? ("present" as const) : ("absent" as const) })),
      );
    }

    // 4 задания со сроком; сдаёт доля учеников по профилю; проверка через p.hours
    for (let a = 0; a < 4; a++) {
      const due = new Date(now - (25 - a * 5) * DAY);
      const [asg] = await db.insert(s.assignment).values({ schoolId: sch.id, groupId: g.id, title: `Эссе ${a + 1}`, kind: "writing_task2", dueAt: due }).returning();
      for (const [j, u] of students.entries()) {
        if ((a * 4 + j) % 10 >= p.submit * 10) continue;
        const at = new Date(due.getTime() - 2 * HOUR);
        const [sub] = await db.insert(s.submission).values({ schoolId: sch.id, assignmentId: asg.id, studentId: u.id, text: "—", status: "reviewed", submittedAt: at }).returning();
        const overall = 5 + (j < p.improve ? a * 0.5 : 0.5 - (a % 2) * 0.5);
        await db.insert(s.feedback).values({
          schoolId: sch.id,
          submissionId: sub.id,
          source: "teacher",
          status: "published",
          model: "bench-demo",
          body: { criteria: {}, overall, summary: "", strengths: [], improvements: [], comments: [] },
          createdAt: at,
          publishedAt: new Date(Math.min(now - HOUR, at.getTime() + p.hours * HOUR)),
        });
      }
    }
    console.log(`Школа bench-demo-${i + 1}: посещаемость ~${p.attend * 100}%, сдача ~${p.submit * 100}%, проверка ~${p.hours} ч`);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
