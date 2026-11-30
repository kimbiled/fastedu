/**
 * ДЕМО-ПАРЫ «AI vs преподаватель» для страницы «Точность AI-проверки»
 * (кабинет: /insights/ai; платформа: /accuracy?preview=demo — только в разработке).
 *
 * Зачем: у засеянных проверок нет aiBody (исходного черновика AI), поэтому
 * страницу точности не на чем посмотреть. Скрипт создаёт в школе fast:
 *   - архивную группу «Демо · Точность AI» (преподаватель teacher@fast.test);
 *   - 4 демо-учеников без входа (accuracy-demo-N@fast.test, имя «Демо · ученик N»);
 *   - 9 заданий (6 Writing, 3 Speaking), сдачи и опубликованные проверки:
 *     aiBody — «черновик AI», body — «оценка преподавателя», model = "demo-seed".
 * Итого 36 пар — больше порога 30, чтобы были видны проценты.
 *
 * ЭТО НЕ РЕАЛЬНЫЕ ДАННЫЕ. Страницы помечают такие пары «Демо»; публичная
 * страница /accuracy их не показывает (кроме ?preview=demo вне прода).
 * Расхождения сгенерированы детерминированно: в основном 0 / ±0.5, иногда ±1,
 * у части работ AI сдвинут целиком на балл, небольшое завышение по LR и
 * занижение по P — чтобы было что показать.
 *
 * Идемпотентен: удаляет прошлую демо-группу (каскад — задания, сдачи, проверки)
 * и демо-учеников, потом создаёт заново. Ничего другого не трогает.
 *
 * Запуск (после npm run db:seed):
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-accuracy.ts
 * Удалить демо-пары:
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-accuracy.ts --remove
 */
import { and, eq, like } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { overallFromCriteria, roundBand } from "@/features/grading/bands";

const GROUP = "Демо · Точность AI";
const DEMO = "Демо · ";
const EMAIL = (i: number) => `accuracy-demo-${i}@fast.test`;
const DAY = 864e5;

function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

const TASKS: { title: string; kind: "writing_task1" | "writing_task2" | "speaking"; text: string }[] = [
  { title: "Opinion essay: city parks", kind: "writing_task2", text: "Many people think that cities should spend more money on parks. In my opinion, green spaces are essential for health, although housing is also important." },
  { title: "Discussion: online shopping", kind: "writing_task2", text: "Online shopping has become very popular. Some people say it harms local shops, while others believe it gives customers more choice." },
  { title: "Task 1: bar chart, water use", kind: "writing_task1", text: "The bar chart compares water consumption in three countries between 2000 and 2020. Overall, usage rose in all of them." },
  { title: "Problem–solution: noise", kind: "writing_task2", text: "Noise in big cities is a growing problem. The main cause is traffic, and the best solution is better public transport." },
  { title: "Advantages: gap year", kind: "writing_task2", text: "Taking a gap year before university is common in some countries. The advantages of this experience outweigh the disadvantages." },
  { title: "Task 1: process, recycling", kind: "writing_task1", text: "The diagram shows how glass bottles are recycled. There are six stages, beginning with collection and ending with new bottles." },
  { title: "Speaking Part 2: a place you like", kind: "speaking", text: "I would like to talk about a park near my house. I go there almost every weekend with my friends because it is quiet." },
  { title: "Speaking Part 1: hobbies", kind: "speaking", text: "In my free time I usually read books and play football. I started playing football when I was seven years old." },
  { title: "Speaking Part 3: technology", kind: "speaking", text: "I think technology has changed education a lot. Students can find information quickly, but sometimes they don't check it." },
];

const keysFor = (kind: string) => (kind === "speaking" ? ["FC", "LR", "GRA", "P"] : [kind === "writing_task1" ? "TA" : "TR", "CC", "LR", "GRA"]);

/** Сдвиг AI относительно преподавателя: чаще 0/±0.5, иногда ±1; небольшой перекос по LR и P. */
function aiShift(r: () => number, key: string) {
  const x = r();
  let d = x < 0.42 ? 0 : x < 0.66 ? 0.5 : x < 0.88 ? -0.5 : x < 0.95 ? 1 : -1;
  if (key === "LR" && r() < 0.3) d += 0.5;
  if (key === "P" && r() < 0.35) d -= 0.5;
  return d;
}

async function main() {
  const remove = process.argv.includes("--remove");
  const school = await db.query.school.findFirst({ where: eq(s.school.slug, "fast") });
  if (!school) throw new Error("Школа fast не найдена — сначала npm run db:seed");
  const teacher = (await db.query.user.findFirst({ where: eq(s.user.email, "teacher@fast.test") }))?.id;
  if (!teacher) throw new Error("Нет teacher@fast.test — сначала npm run db:seed");

  // 1. Убрать прошлые демо-пары.
  await db.delete(s.group).where(and(eq(s.group.schoolId, school.id), eq(s.group.name, GROUP)));
  await db.delete(s.user).where(like(s.user.email, "accuracy-demo-%@fast.test"));
  if (remove) {
    console.log("Демо-пары точности AI удалены.");
    process.exit(0);
  }

  // 2. Архивная группа и демо-ученики (без пароля — войти нельзя).
  const [grp] = await db
    .insert(s.group)
    .values({ schoolId: school.id, name: GROUP, program: "ielts", level: "демо", teacherId: teacher, archived: true, maxStudents: 6 })
    .returning();
  const students: string[] = [];
  for (let i = 1; i <= 4; i++) {
    const id = crypto.randomUUID();
    await db.insert(s.user).values({ id, name: `${DEMO}ученик ${i}`, email: EMAIL(i), emailVerified: false });
    await db.insert(s.membership).values({ schoolId: school.id, userId: id, role: "student" });
    await db.insert(s.groupMember).values({ groupId: grp.id, studentId: id });
    students.push(id);
  }

  // 3. Задания, сдачи и опубликованные проверки с исходным черновиком AI.
  const r = rng(7);
  const now = Date.now();
  let pairs = 0;
  for (const [ti, task] of TASKS.entries()) {
    const created = new Date(now - (60 - ti * 6) * DAY);
    const [asg] = await db
      .insert(s.assignment)
      .values({
        schoolId: school.id,
        groupId: grp.id,
        title: DEMO + task.title,
        instructions: "Демо-задание для страницы точности AI. Не настоящая работа.",
        kind: task.kind,
        dueAt: new Date(created.getTime() + 5 * DAY),
        createdBy: teacher,
        createdAt: created,
      })
      .returning();

    for (const [si, studentId] of students.entries()) {
      const submittedAt = new Date(created.getTime() + (3 + si) * DAY);
      const [sub] = await db
        .insert(s.submission)
        .values({
          schoolId: school.id,
          assignmentId: asg.id,
          studentId,
          text: task.kind === "speaking" ? null : `[Демо-работа] ${task.text}`,
          status: "reviewed",
          submittedAt,
        })
        .returning();

      const level = 5 + Math.floor(r() * 5) * 0.5; // 5.0–7.0
      const human: Record<string, number> = {};
      const ai: Record<string, number> = {};
      // Иногда AI «уезжает» на всю работу целиком (щедрее/строже на балл) — так бывает в жизни.
      const roll = r();
      const drift = roll < 0.14 ? 1 : roll < 0.22 ? -1 : 0;
      for (const k of keysFor(task.kind)) {
        human[k] = roundBand(level + (r() < 0.3 ? -0.5 : r() < 0.3 ? 0.5 : 0));
        ai[k] = Math.min(9, roundBand(human[k] + aiShift(r, k) + drift));
      }
      const quote = task.text.split(" ").slice(0, 5).join(" ");
      const common = {
        strengths: ["Демо: понятная структура ответа."],
        comments: [{ quote, issue: "Демо-комментарий к фрагменту.", criterion: "GRA" }],
        ...(task.kind === "speaking" ? { transcript: `[Демо-расшифровка] ${task.text}` } : {}),
      };
      const aiBody: s.FeedbackBody = {
        criteria: ai,
        overall: overallFromCriteria(ai),
        summary: "Демо-черновик AI (scripts/seed-accuracy.ts) — не настоящая оценка.",
        improvements: ["Демо: AI предложил бы шаги для роста здесь."],
        ...common,
      };
      const body: s.FeedbackBody = {
        criteria: human,
        overall: overallFromCriteria(human),
        summary: "Демо-оценка преподавателя после правки черновика AI (scripts/seed-accuracy.ts).",
        improvements: ["Демо: шаги после правки преподавателя."],
        ...common,
      };
      const publishedAt = new Date(Math.min(now - 3600_000, submittedAt.getTime() + (20 + Math.round(r() * 30)) * 3600_000));
      await db.insert(s.feedback).values({
        schoolId: school.id,
        submissionId: sub.id,
        source: "ai",
        status: "published",
        aiBody,
        body,
        lang: "ru",
        model: "demo-seed",
        reviewerId: teacher,
        createdAt: new Date(submittedAt.getTime() + 60_000),
        publishedAt,
      });
      pairs++;
    }
  }

  console.log(`Демо-пары точности AI: ${pairs} (группа «${GROUP}», архивная; model=demo-seed). Удалить: --remove`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
