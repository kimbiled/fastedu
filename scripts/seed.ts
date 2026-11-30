/**
 * Наполняет базу для разработки:
 *  - школа FAST EDUCATION (slug "fast") — первый клиент платформы;
 *  - демо-аккаунты всех ролей (пароль fastedu123) с согласиями текущей версии;
 *  - группа, уроки на текущую неделю, одно задание Writing Task 2;
 *  - все тесты из src/content/tests/*.json.
 *
 * Запуск: npm run db:seed   (идемпотентен: повторный запуск ничего не ломает)
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { CONSENT_VERSION } from "@/config/platform";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";

const PASSWORD = "fastedu123";

async function ensureUser(email: string, name: string) {
  const existing = await db.query.user.findFirst({ where: eq(s.user.email, email) });
  if (existing) return existing.id;
  const res = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name } });
  return res.user.id;
}

async function main() {
  // Школа
  let school = await db.query.school.findFirst({ where: eq(s.school.slug, "fast") });
  if (!school) {
    [school] = await db
      .insert(s.school)
      .values({ slug: "fast", name: "FAST EDUCATION", city: "Астана", plan: "exam", brandColor: "#2440ff" })
      .returning();
  }

  const people = {
    owner: await ensureUser("owner@fast.test", "Владелец FAST"),
    teacher: await ensureUser("teacher@fast.test", "Айгерим Преподаватель"),
    student: await ensureUser("student@fast.test", "Данияр Ученик"),
    student2: await ensureUser("student2@fast.test", "Алина Ученица"),
    parent: await ensureUser("parent@fast.test", "Родитель Данияра"),
  };
  const roles: [string, s.Role][] = [
    [people.owner, "owner"],
    [people.teacher, "teacher"],
    [people.student, "student"],
    [people.student2, "student"],
    [people.parent, "parent"],
  ];
  for (const [userId, role] of roles) {
    await db.insert(s.membership).values({ schoolId: school.id, userId, role }).onConflictDoNothing();
  }
  await db
    .insert(s.parentLink)
    .values({ schoolId: school.id, parentUserId: people.parent, studentUserId: people.student })
    .onConflictDoNothing();

  // Согласия текущей версии (без них AI-проверка с настоящим ключом откажет). Только недостающие.
  for (const userId of Object.values(people)) {
    for (const kind of ["pd_processing", "cross_border_ai"] as const) {
      const has = await db.query.consent.findFirst({
        where: and(
          eq(s.consent.userId, userId),
          eq(s.consent.kind, kind),
          eq(s.consent.textVersion, CONSENT_VERSION),
          isNull(s.consent.revokedAt),
        ),
      });
      if (!has) await db.insert(s.consent).values({ userId, kind, textVersion: CONSENT_VERSION, grantedByUserId: userId });
    }
  }

  // Группа и уроки
  let grp = await db.query.group.findFirst({
    where: and(eq(s.group.schoolId, school.id), eq(s.group.name, "IELTS Standard · вечер")),
  });
  if (!grp) {
    [grp] = await db
      .insert(s.group)
      .values({
        schoolId: school.id,
        name: "IELTS Standard · вечер",
        program: "ielts",
        level: "B1+",
        teacherId: people.teacher,
        schedule: [
          { weekday: 1, time: "19:00", durationMin: 90 },
          { weekday: 3, time: "19:00", durationMin: 90 },
          { weekday: 5, time: "19:00", durationMin: 90 },
        ],
      })
      .returning();
    for (const st of [people.student, people.student2]) {
      await db.insert(s.groupMember).values({ groupId: grp.id, studentId: st }).onConflictDoNothing();
    }
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    for (const offset of [0, 2, 4]) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + offset);
      d.setHours(19, 0, 0, 0);
      await db.insert(s.lesson).values({ schoolId: school.id, groupId: grp.id, startsAt: d, durationMin: 90, topic: "Writing Task 2: opinion essay" });
    }
    const due = new Date(now.getTime() + 3 * 864e5);
    await db.insert(s.assignment).values({
      schoolId: school.id,
      groupId: grp.id,
      title: "Opinion essay: remote work",
      instructions:
        "Some people believe that working from home benefits both employees and employers. To what extent do you agree or disagree? Write at least 250 words.",
      kind: "writing_task2",
      dueAt: due,
      createdBy: people.teacher,
    });
  }

  // Тесты из файлов
  const dir = path.resolve("src/content/tests");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
  for (const f of files) {
    const raw = JSON.parse(await readFile(path.join(dir, f), "utf8")) as {
      id: string;
      title: string;
      isDemo?: boolean;
      content: s.TestRow["content"];
    };
    await db
      .insert(s.test)
      .values({ id: raw.id, exam: raw.content.exam, title: raw.title, isDemo: raw.isDemo ?? false, content: raw.content })
      .onConflictDoUpdate({ target: s.test.id, set: { title: raw.title, content: raw.content, isDemo: raw.isDemo ?? false } });
  }

  console.log(`Seed ok: school=fast, tests=${files.length}. Вход: owner|teacher|student|parent@fast.test / ${PASSWORD}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
