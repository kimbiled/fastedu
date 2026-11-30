/**
 * ДЕМО-АКТИВНОСТЬ для дашбордов (только для разработки и показа).
 *
 * Добавляет в школу fast, группу «IELTS Standard · вечер» 8 недель прошлого:
 * уроки пн/ср/пт 19:00 с посещаемостью, задания Writing со сроками, сдачи
 * и опубликованные проверки для student@ и student2@, плюс одна работа,
 * которая ждёт проверки 3 дня. Всё помечено: тема урока и название задания
 * начинаются с «Демо · », у проверок model = "demo-seed".
 *
 * Идемпотентен: сначала удаляет прошлую демо-активность (по пометкам), потом
 * создаёт заново. Реальные данные не трогает, кроме даты вступления демо-учеников
 * в группу (сдвигается на 9 недель назад, чтобы статистика их учитывала).
 *
 * Запуск (после npm run db:seed):
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-activity.ts
 */
import { and, eq, gt, gte, inArray, like, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";

const DEMO = "Демо · ";
const DAY = 864e5;
const OFFSET = 5 * 3600_000; // Казахстан, UTC+5

/** Детерминированный «случай»: одни и те же данные при каждом запуске. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

/** 19:00 по часам школы в день d (UTC-дата). */
function at1900(d: Date) {
  const local = new Date(d.getTime() + OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 19, 0) - OFFSET);
}

const TOPICS = [
  "Writing Task 2: opinion essay",
  "Coherence: linking paragraphs",
  "Lexical resource: collocations",
  "Grammar: complex sentences",
  "Task 1: describing trends",
  "Speaking Part 2: cue cards",
];

const ESSAYS = [
  "Some people believe that working from home benefits both employees and employers. In my opinion, the advantages clearly outweigh the drawbacks, although some problems should not be ignored. Firstly, remote work saves time that people usually spend on commuting. Secondly, companies can reduce the cost of offices. However, communication between colleagues may become more difficult.",
  "It is often argued that governments should spend more money on public transport than on roads. I partly agree with this view. On the one hand, buses and trains reduce traffic and pollution in big cities. On the other hand, people in villages still depend on cars, so roads are also important for them.",
  "Nowadays many students choose to study abroad. This essay will discuss why this happens and whether it is a positive development. The main reason is the quality of education in other countries. In addition, living abroad helps young people become more independent. Overall, I believe it is a positive trend.",
];

const ASSIGNMENTS = [
  { title: "Opinion essay: remote work", kind: "writing_task2" as const },
  { title: "Discussion: public transport", kind: "writing_task2" as const },
  { title: "Task 1: line graph, energy use", kind: "writing_task1" as const },
  { title: "Advantages essay: studying abroad", kind: "writing_task2" as const },
  { title: "Problem–solution: city traffic", kind: "writing_task2" as const },
  { title: "Opinion essay: online learning", kind: "writing_task2" as const },
];

const IMPROVEMENTS = ["Больше связок между абзацами", "Разнообразнее лексика по теме", "Проверять согласование времён", "Чётче позиция во вступлении"];

async function main() {
  const school = await db.query.school.findFirst({ where: eq(s.school.slug, "fast") });
  if (!school) throw new Error("Школа fast не найдена — сначала npm run db:seed");
  const grp = await db.query.group.findFirst({ where: and(eq(s.group.schoolId, school.id), eq(s.group.name, "IELTS Standard · вечер")) });
  if (!grp) throw new Error("Группа «IELTS Standard · вечер» не найдена — сначала npm run db:seed");
  const byEmail = async (email: string) => (await db.query.user.findFirst({ where: eq(s.user.email, email) }))?.id;
  const teacher = await byEmail("teacher@fast.test");
  const daniyar = await byEmail("student@fast.test");
  const alina = await byEmail("student2@fast.test");
  if (!teacher || !daniyar || !alina) throw new Error("Нет демо-аккаунтов — сначала npm run db:seed");

  // 1. Убрать прошлую демо-активность (каскад удалит отметки, сдачи и проверки).
  await db.delete(s.lesson).where(and(eq(s.lesson.groupId, grp.id), like(s.lesson.topic, `${DEMO}%`)));
  await db.delete(s.assignment).where(and(eq(s.assignment.groupId, grp.id), like(s.assignment.title, `${DEMO}%`)));
  await db.delete(s.feedback).where(and(eq(s.feedback.schoolId, school.id), eq(s.feedback.model, "demo-seed")));

  // 2. Ученики в группе 9 недель.
  const joined = new Date(Date.now() - 63 * DAY);
  await db
    .update(s.groupMember)
    .set({ joinedAt: joined })
    .where(and(eq(s.groupMember.groupId, grp.id), inArray(s.groupMember.studentId, [daniyar, alina]), gt(s.groupMember.joinedAt, joined)));
  for (const st of [daniyar, alina]) await db.insert(s.groupMember).values({ groupId: grp.id, studentId: st, joinedAt: joined }).onConflictDoNothing();

  // 3. Уроки пн/ср/пт за 8 прошлых недель (до вчерашнего дня) и посещаемость.
  const now = Date.now();
  const lessons: { id: string; startsAt: Date }[] = [];
  for (let d = 56; d >= 1; d--) {
    const day = new Date(now - d * DAY);
    const wd = new Date(day.getTime() + OFFSET).getUTCDay(); // 1 пн … 5 пт
    if (wd !== 1 && wd !== 3 && wd !== 5) continue;
    const startsAt = at1900(day);
    if (startsAt.getTime() > now - 3 * 3600_000) continue;
    // В этот день у группы уже есть настоящий урок — демо не дублируем.
    const dayStart = new Date(startsAt.getTime() - 19 * 3600_000);
    const existing = await db.query.lesson.findFirst({
      where: and(eq(s.lesson.groupId, grp.id), gte(s.lesson.startsAt, dayStart), lt(s.lesson.startsAt, new Date(dayStart.getTime() + DAY))),
    });
    if (existing) continue;
    const [l] = await db
      .insert(s.lesson)
      .values({ schoolId: school.id, groupId: grp.id, startsAt, durationMin: 90, topic: DEMO + TOPICS[lessons.length % TOPICS.length] })
      .returning({ id: s.lesson.id, startsAt: s.lesson.startsAt });
    lessons.push(l);
  }
  const r = rng(42);
  // Последний урок оставляем без отметки — виджет «Уроки без отметки».
  const marked = lessons.slice(0, -1);
  for (const [i, l] of marked.entries()) {
    const tail = marked.length - i; // 1 — последний отмеченный
    const dRoll = r();
    const daniyarStatus: s.AttendanceStatus = dRoll < 0.08 ? "absent" : dRoll < 0.2 ? "late" : dRoll < 0.24 ? "excused" : "present";
    const aRoll = r();
    // Алина: в начале ходит, последние два урока подряд пропустила — зона риска.
    const alinaStatus: s.AttendanceStatus = tail <= 2 ? "absent" : aRoll < 0.15 ? "absent" : aRoll < 0.25 ? "late" : "present";
    await db.insert(s.attendance).values([
      { lessonId: l.id, studentId: daniyar, status: daniyarStatus, markedBy: teacher, markedAt: new Date(l.startsAt.getTime() + 95 * 60_000) },
      { lessonId: l.id, studentId: alina, status: alinaStatus, markedBy: teacher, markedAt: new Date(l.startsAt.getTime() + 95 * 60_000) },
    ]);
  }

  // 4. Задания: раз в ~9 дней, срок через 5 дней после выдачи.
  // Данияр сдаёт всё (одно — с опозданием), баллы растут. Алина сдала первые 4, баллы падают, потом перестала сдавать.
  const danScores = [5.5, 5.5, 6, 6, 6.5, 6.5];
  const alinaScores = [6.5, 6, 5.5, 5];
  const crit = (overall: number, weak: "GRA" | "CC", kind: string) => {
    const tr = kind === "writing_task1" ? "TA" : "TR";
    const c: Record<string, number> = { [tr]: overall, CC: overall, LR: overall, GRA: overall };
    c[weak] = overall - 0.5;
    c.LR = Math.min(9, overall + 0.5);
    return c;
  };
  for (const [i, a] of ASSIGNMENTS.entries()) {
    const created = new Date(now - (54 - i * 9) * DAY);
    const due = at1900(new Date(created.getTime() + 5 * DAY));
    if (due.getTime() > now) break;
    const [asg] = await db
      .insert(s.assignment)
      .values({
        schoolId: school.id,
        groupId: grp.id,
        title: DEMO + a.title,
        instructions: "Демо-задание для проверки дашбордов. Напишите эссе по теме.",
        kind: a.kind,
        dueAt: due,
        createdBy: teacher,
        createdAt: created,
      })
      .returning();

    const subs: { student: string; score: number; late: boolean; weak: "GRA" | "CC" }[] = [{ student: daniyar, score: danScores[i], late: i === 2, weak: "GRA" }];
    if (i < 4) subs.push({ student: alina, score: alinaScores[i], late: false, weak: "CC" });

    for (const sub of subs) {
      const submittedAt = new Date(due.getTime() + (sub.late ? 20 : -26 + Math.round(r() * 20)) * 3600_000);
      const [row] = await db
        .insert(s.submission)
        .values({
          schoolId: school.id,
          assignmentId: asg.id,
          studentId: sub.student,
          text: `[Демо-работа] ${ESSAYS[(i + (sub.student === alina ? 1 : 0)) % ESSAYS.length]}`,
          status: "reviewed",
          submittedAt,
        })
        .returning();
      const lastDaniyar = sub.student === daniyar && i === ASSIGNMENTS.length - 1;
      const reviewHours = 18 + Math.round(r() * 40);
      const body: s.FeedbackBody = {
        criteria: crit(sub.score, sub.weak, a.kind),
        overall: sub.score,
        summary: `Демо-оценка: ${sub.score >= 6 ? "работа уверенная, позиция понятна" : "мысль понятна, но не хватает связности"}. Следующий шаг — ${sub.weak === "GRA" ? "сложные предложения без ошибок" : "связки между абзацами"}.`,
        strengths: ["Понятная позиция во вступлении"],
        improvements: [IMPROVEMENTS[sub.weak === "CC" ? 0 : 2], IMPROVEMENTS[i % 2 === 0 ? 1 : 3]],
        comments: [
          { quote: ESSAYS[(i + (sub.student === alina ? 1 : 0)) % ESSAYS.length].split(" ").slice(0, 4).join(" "), issue: "Демо-комментарий: начало можно сделать точнее", criterion: sub.weak },
        ],
      };
      if (lastDaniyar) {
        // Последняя работа ждёт проверки: черновик AI, сдана 3 дня назад.
        await db.update(s.submission).set({ status: "ai_drafted", submittedAt: new Date(now - 3 * DAY) }).where(eq(s.submission.id, row.id));
        await db.insert(s.feedback).values({
          schoolId: school.id,
          submissionId: row.id,
          source: "ai",
          status: "draft",
          body,
          model: "demo-seed",
          createdAt: new Date(now - 3 * DAY + 60_000),
        });
        continue;
      }
      await db.insert(s.feedback).values({
        schoolId: school.id,
        submissionId: row.id,
        source: "teacher",
        status: "published",
        body,
        model: "demo-seed",
        reviewerId: teacher,
        createdAt: new Date(submittedAt.getTime() + 60_000),
        publishedAt: new Date(Math.min(now - 3600_000, submittedAt.getTime() + reviewHours * 3600_000)),
      });
    }
  }

  console.log(`Демо-активность: уроков ${lessons.length} (отмечено ${marked.length}), заданий ${ASSIGNMENTS.length}. Пометка «${DEMO}», model=demo-seed.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
