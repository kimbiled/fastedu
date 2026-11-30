"use server";

import { and, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  assignment,
  attendance,
  feedback,
  group,
  groupMember,
  invite,
  lesson,
  membership,
  parentLink,
  school,
  submission,
  test,
  type AttendanceStatus,
  type FeedbackBody,
} from "@/lib/db/schema";
import { ADMINS, requireSchoolAccess, STAFF } from "@/lib/tenant";
import { memberOfSchool, staffFeedback, staffGroup, staffLesson, studentAssignment } from "./access";
import { generateLessonPlan, publishFeedback, requestSubmissionDraft } from "@/features/grading";
import { countWords, MIN_WORDS } from "./labels";
import { addDays, fromLocal, localParts, parseLocalInput, startOfLocalDay } from "./time";

/**
 * Все server actions кабинета. Каждое действие получает slug связанным
 * аргументом, заново проверяет доступ (requireSchoolAccess) и сверяет
 * school_id всех id, пришедших из браузера.
 */

export type FormState = { ok?: boolean; error?: string; message?: string } | null;

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const fail = (error: string): FormState => ({ error });

/* ── Группы ──────────────────────────────────────────────────────── */

const slotSchema = z.object({
  weekday: z.number().int().min(1).max(7),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  durationMin: z.number().int().min(15).max(240),
});

const groupSchema = z.object({
  name: z.string().min(2, "Название — от 2 символов").max(80),
  program: z.enum(["ielts", "sat", "general"]),
  level: z.string().max(40),
  teacherId: z.string(),
  maxStudents: z.coerce.number().int().min(1, "Минимум 1 ученик").max(30, "Максимум 30"),
  meetingUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Ссылка должна начинаться с https://" })]),
  schedule: z.array(slotSchema).max(14),
});

async function parseGroup(schoolId: string, fd: FormData) {
  let schedule: unknown = [];
  try {
    schedule = JSON.parse(str(fd, "schedule") || "[]");
  } catch {
    return { error: "Не удалось прочитать расписание" } as const;
  }
  const parsed = groupSchema.safeParse({
    name: str(fd, "name"),
    program: str(fd, "program"),
    level: str(fd, "level"),
    teacherId: str(fd, "teacherId"),
    maxStudents: str(fd, "maxStudents") || 6,
    meetingUrl: str(fd, "meetingUrl"),
    schedule,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Проверьте поля" } as const;
  const v = parsed.data;
  if (v.teacherId && !(await memberOfSchool(schoolId, v.teacherId, STAFF))) {
    return { error: "Преподаватель не найден в школе" } as const;
  }
  return {
    values: {
      name: v.name,
      program: v.program,
      level: v.level || null,
      teacherId: v.teacherId || null,
      maxStudents: v.maxStudents,
      meetingUrl: v.meetingUrl || null,
      schedule: v.schedule as (typeof group.$inferInsert)["schedule"],
    },
  } as const;
}

export async function createGroup(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const r = await parseGroup(ctx.school.id, fd);
  if ("error" in r) return fail(r.error!);
  const [g] = await db
    .insert(group)
    .values({ ...r.values, schoolId: ctx.school.id })
    .returning({ id: group.id });
  redirect(`/groups/${g.id}`);
}

export async function updateGroup(slug: string, groupId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const g = await staffGroup(ctx, groupId);
  if (!g) return fail("Группа не найдена");
  const r = await parseGroup(ctx.school.id, fd);
  if ("error" in r) return fail(r.error!);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(groupMember).where(eq(groupMember.groupId, g.id));
  if (r.values.maxStudents < n) return fail(`В группе уже ${n} учеников — лимит не может быть меньше`);
  await db.update(group).set(r.values).where(and(eq(group.id, g.id), eq(group.schoolId, ctx.school.id)));
  refresh();
  return { ok: true, message: "Сохранено" };
}

/** Состав группы меняет только владелец/админ: иначе преподаватель мог бы «забрать» любого ученика школы. */
export async function addGroupMember(slug: string, groupId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const g = await staffGroup(ctx, groupId);
  if (!g) return fail("Группа не найдена");
  const studentId = str(fd, "studentId");
  if (!studentId || !(await memberOfSchool(ctx.school.id, studentId, ["student"]))) return fail("Выберите ученика школы");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(groupMember).where(eq(groupMember.groupId, g.id));
  if (n >= g.maxStudents) return fail(`Группа заполнена: ${n} из ${g.maxStudents}`);
  await db.insert(groupMember).values({ groupId: g.id, studentId }).onConflictDoNothing();
  refresh();
  return { ok: true, message: "Ученик добавлен" };
}

export async function removeGroupMember(slug: string, groupId: string, studentId: string) {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const g = await staffGroup(ctx, groupId);
  if (!g) return;
  await db.delete(groupMember).where(and(eq(groupMember.groupId, g.id), eq(groupMember.studentId, studentId)));
  refresh();
}

/* ── Уроки ───────────────────────────────────────────────────────── */

/** Уроки по слотам расписания на 4 недели вперёд. Существующие не дублирует. */
export async function generateLessons(slug: string, groupId: string): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const g = await staffGroup(ctx, groupId);
  if (!g) return fail("Группа не найдена");
  if (!g.schedule.length) return fail("Сначала задайте расписание группы");

  const now = new Date();
  const from = startOfLocalDay(now);
  const to = addDays(from, 28);
  const existing = await db
    .select({ startsAt: lesson.startsAt })
    .from(lesson)
    .where(and(eq(lesson.groupId, g.id), gte(lesson.startsAt, from), lt(lesson.startsAt, to)));
  const taken = new Set(existing.map((e) => e.startsAt.getTime()));

  const rows: (typeof lesson.$inferInsert)[] = [];
  for (let i = 0; i < 28; i++) {
    const day = localParts(addDays(from, i));
    for (const slot of g.schedule) {
      if (slot.weekday !== day.weekday) continue;
      const [hh, mm] = slot.time.split(":").map(Number);
      const startsAt = fromLocal(day.y, day.m, day.d, hh, mm);
      if (startsAt < now || taken.has(startsAt.getTime())) continue;
      taken.add(startsAt.getTime());
      rows.push({ schoolId: ctx.school.id, groupId: g.id, startsAt, durationMin: slot.durationMin });
    }
  }
  if (rows.length) await db.insert(lesson).values(rows);
  refresh();
  return { ok: true, message: rows.length ? `Создано уроков: ${rows.length}` : "Все уроки на 4 недели уже есть" };
}

export async function addLesson(slug: string, groupId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const g = await staffGroup(ctx, groupId);
  if (!g) return fail("Группа не найдена");
  const startsAt = parseLocalInput(str(fd, "startsAt"));
  if (!startsAt) return fail("Укажите дату и время");
  const durationMin = Number(str(fd, "durationMin") || 90);
  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 240) return fail("Длительность — от 15 до 240 минут");
  await db.insert(lesson).values({
    schoolId: ctx.school.id,
    groupId: g.id,
    startsAt,
    durationMin,
    topic: str(fd, "topic").slice(0, 200) || null,
  });
  refresh();
  return { ok: true, message: "Урок добавлен" };
}

export async function deleteLesson(slug: string, lessonId: string) {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffLesson(ctx, lessonId);
  if (!found) return;
  await db.delete(lesson).where(and(eq(lesson.id, lessonId), eq(lesson.schoolId, ctx.school.id)));
  redirect(`/groups/${found.group.id}`);
}

export async function saveLesson(slug: string, lessonId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffLesson(ctx, lessonId);
  if (!found) return fail("Урок не найден");
  const plan = str(fd, "plan");
  if (plan.length > 20000) return fail("План слишком длинный");
  await db
    .update(lesson)
    .set({ topic: str(fd, "topic").slice(0, 200) || null, plan: plan || null })
    .where(and(eq(lesson.id, lessonId), eq(lesson.schoolId, ctx.school.id)));
  refresh();
  return { ok: true, message: "План сохранён" };
}

/** План урока от AI. Возвращает markdown — преподаватель правит и сохраняет. */
export async function aiLessonPlan(slug: string, lessonId: string): Promise<{ plan?: string; error?: string }> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  if (!(await staffLesson(ctx, lessonId))) return { error: "Урок не найден" };
  try {
    const plan = await generateLessonPlan(lessonId);
    return { plan };
  } catch (e) {
    console.error("[classroom] generateLessonPlan", e);
    return { error: "AI не смог собрать план. Попробуйте ещё раз или напишите вручную." };
  }
}

/* ── Посещаемость ────────────────────────────────────────────────── */

const ATT: AttendanceStatus[] = ["present", "absent", "late", "excused"];

async function rosterIds(groupId: string) {
  const rows = await db.select({ id: groupMember.studentId }).from(groupMember).where(eq(groupMember.groupId, groupId));
  return rows.map((r) => r.id);
}

export async function markAttendance(
  slug: string,
  lessonId: string,
  studentId: string,
  status: AttendanceStatus,
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffLesson(ctx, lessonId);
  if (!found) return { ok: false, error: "Урок не найден" };
  if (!ATT.includes(status)) return { ok: false, error: "Неизвестная отметка" };
  if (!(await rosterIds(found.group.id)).includes(studentId)) return { ok: false, error: "Ученика нет в группе" };
  await db
    .insert(attendance)
    .values({ lessonId, studentId, status, markedBy: ctx.user.id })
    .onConflictDoUpdate({
      target: [attendance.lessonId, attendance.studentId],
      set: { status, markedBy: ctx.user.id, markedAt: new Date() },
    });
  refresh();
  return { ok: true };
}

/** «Все были»: отмечает присутствие тем, у кого ещё нет отметки. */
export async function markRestPresent(slug: string, lessonId: string): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffLesson(ctx, lessonId);
  if (!found) return { ok: false, error: "Урок не найден" };
  const ids = await rosterIds(found.group.id);
  if (ids.length) {
    await db
      .insert(attendance)
      .values(ids.map((studentId) => ({ lessonId, studentId, status: "present" as const, markedBy: ctx.user.id })))
      .onConflictDoNothing();
  }
  refresh();
  return { ok: true };
}

/* ── Задания ─────────────────────────────────────────────────────── */

const assignmentSchema = z.object({
  title: z.string().min(2, "Название — от 2 символов").max(160),
  kind: z.enum(["writing_task1", "writing_task2", "speaking", "file", "test"], { error: "Выберите тип" }),
  instructions: z.string().max(5000),
});

export async function createAssignment(slug: string, groupId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const g = await staffGroup(ctx, groupId);
  if (!g) return fail("Группа не найдена");
  const parsed = assignmentSchema.safeParse({ title: str(fd, "title"), kind: str(fd, "kind"), instructions: str(fd, "instructions") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте поля");
  const v = parsed.data;

  let testId: string | null = null;
  if (v.kind === "test") {
    testId = str(fd, "testId");
    const t = testId
      ? await db.query.test.findFirst({ where: and(eq(test.id, testId), eq(test.published, true)) })
      : null;
    if (!t || (t.schoolId && t.schoolId !== ctx.school.id)) return fail("Выберите тест");
  }
  const dueRaw = str(fd, "dueAt");
  const dueAt = dueRaw ? parseLocalInput(dueRaw) : null;
  if (dueRaw && !dueAt) return fail("Неверный срок");

  await db.insert(assignment).values({
    schoolId: ctx.school.id,
    groupId: g.id,
    title: v.title,
    kind: v.kind,
    instructions: v.instructions || null,
    testId,
    dueAt,
    createdBy: ctx.user.id,
  });
  refresh();
  return { ok: true, message: "Задание создано" };
}

/* ── Люди и приглашения ─────────────────────────────────────────── */

function inviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function createInvite(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const role = str(fd, "role");
  if (!["student", "teacher", "parent", "admin"].includes(role)) return fail("Выберите роль");
  if (role === "admin" && ctx.role !== "owner") return fail("Администратора приглашает только владелец");

  const groupId = str(fd, "groupId") || null;
  if (groupId) {
    const g = await db.query.group.findFirst({ where: and(eq(group.id, groupId), eq(group.schoolId, ctx.school.id)) });
    if (!g) return fail("Группа не найдена");
  }
  const studentUserId = role === "parent" ? str(fd, "studentUserId") || null : null;
  if (studentUserId && !(await memberOfSchool(ctx.school.id, studentUserId, ["student"]))) return fail("Ученик не найден");

  await db.insert(invite).values({
    schoolId: ctx.school.id,
    role: role as "student" | "teacher" | "parent" | "admin",
    code: inviteCode(),
    groupId: role === "student" || role === "teacher" ? groupId : null,
    studentUserId,
    createdBy: ctx.user.id,
    expiresAt: addDays(new Date(), 14),
  });
  refresh();
  return { ok: true, message: "Ссылка готова — скопируйте её ниже" };
}

export async function deleteInvite(slug: string, inviteId: string) {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  await db.delete(invite).where(and(eq(invite.id, inviteId), eq(invite.schoolId, ctx.school.id), isNull(invite.usedBy)));
  refresh();
}

/** Убрать человека из школы. Владельца убрать нельзя; админа — только владелец. */
export async function removeMember(slug: string, userId: string) {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  if (userId === ctx.user.id) return;
  const m = await memberOfSchool(ctx.school.id, userId);
  if (!m || m.role === "owner") return;
  if (m.role === "admin" && ctx.role !== "owner") return;

  const groupIds = (await db.select({ id: group.id }).from(group).where(eq(group.schoolId, ctx.school.id))).map((g) => g.id);
  await db.transaction(async (tx) => {
    if (groupIds.length) {
      await tx.delete(groupMember).where(and(eq(groupMember.studentId, userId), inArray(groupMember.groupId, groupIds)));
      await tx.update(group).set({ teacherId: null }).where(and(eq(group.schoolId, ctx.school.id), eq(group.teacherId, userId)));
    }
    await tx
      .delete(parentLink)
      .where(
        and(
          eq(parentLink.schoolId, ctx.school.id),
          sql`(${parentLink.parentUserId} = ${userId} or ${parentLink.studentUserId} = ${userId})`,
        ),
      );
    await tx.delete(membership).where(and(eq(membership.schoolId, ctx.school.id), eq(membership.userId, userId)));
  });
  refresh();
}

/* ── Проверка работ ─────────────────────────────────────────────── */

/** Сдача из группы, к которой у сотрудника есть доступ. */
async function staffSubmission(slug: string, submissionId: string) {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const [row] = await db
    .select({ submission, groupId: assignment.groupId })
    .from(submission)
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(and(eq(submission.id, submissionId), eq(submission.schoolId, ctx.school.id), eq(assignment.schoolId, ctx.school.id)))
    .limit(1);
  if (!row || !(await staffGroup(ctx, row.groupId))) return { ctx, row: null };
  return { ctx, row };
}

export async function requestDraft(slug: string, submissionId: string): Promise<FormState> {
  const { row } = await staffSubmission(slug, submissionId);
  if (!row) return fail("Работа не найдена");
  try {
    await requestSubmissionDraft(submissionId);
  } catch (e) {
    console.error("[classroom] requestSubmissionDraft", e);
    return fail("AI-проверка сейчас недоступна. Проверьте вручную.");
  }
  refresh();
  return { ok: true, message: "Запрошено — черновик появится в очереди" };
}

/** Проверка без AI: пустой черновик преподавателя. */
export async function startManualReview(slug: string, submissionId: string) {
  const { ctx, row } = await staffSubmission(slug, submissionId);
  if (!row) return;
  const existing = await db.query.feedback.findFirst({
    where: and(eq(feedback.submissionId, submissionId), eq(feedback.schoolId, ctx.school.id)),
  });
  const id =
    existing?.id ??
    (
      await db
        .insert(feedback)
        .values({ schoolId: ctx.school.id, submissionId, source: "teacher", status: "draft", reviewerId: ctx.user.id })
        .returning({ id: feedback.id })
    )[0].id;
  redirect(`/review/${id}`);
}

const half = z.number().min(0).max(9).refine((n) => Number.isInteger(n * 2), "Шаг 0.5");
const bodySchema = z.object({
  criteria: z.record(z.string().max(8), half),
  overall: half,
  summary: z.string().max(5000),
  strengths: z.array(z.string().max(1000)).max(20),
  improvements: z.array(z.string().max(1000)).max(20),
  comments: z
    .array(
      z.object({
        quote: z.string().max(2000),
        issue: z.string().max(2000),
        suggestion: z.string().max(2000).optional(),
        criterion: z.string().max(8).optional(),
      }),
    )
    .max(100),
  transcript: z.string().max(50000).optional(),
});

export async function reviewFeedback(slug: string, feedbackId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffFeedback(ctx, feedbackId);
  if (!found) return fail("Проверка не найдена или недоступна");

  let raw: unknown;
  try {
    raw = JSON.parse(str(fd, "body"));
  } catch {
    return fail("Не удалось прочитать форму");
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(`Проверьте поле ${issue?.path.join(".") ?? ""}: баллы от 0 до 9 с шагом 0.5`);
  }
  const body: FeedbackBody = {
    ...parsed.data,
    strengths: parsed.data.strengths.filter(Boolean),
    improvements: parsed.data.improvements.filter(Boolean),
    comments: parsed.data.comments.filter((c) => c.quote || c.issue),
  };

  if (str(fd, "intent") === "save") {
    if (found.feedback.status === "published") return fail("Проверка уже опубликована — изменения публикуются заново");
    await db
      .update(feedback)
      .set({ body, status: "draft", reviewerId: ctx.user.id })
      .where(and(eq(feedback.id, feedbackId), eq(feedback.schoolId, ctx.school.id)));
    refresh();
    return { ok: true, message: "Черновик сохранён. Ученик его не видит." };
  }

  try {
    await publishFeedback({ feedbackId, body, reviewerId: ctx.user.id });
  } catch (e) {
    console.error("[classroom] publishFeedback", e);
    return fail("Не удалось опубликовать. Попробуйте ещё раз.");
  }
  refresh();
  return { ok: true, message: "Опубликовано — ученик и родитель видят оценку" };
}

/* ── Домашка ученика ────────────────────────────────────────────── */

/** Запросить AI-черновик, не задерживая ответ ученику и не ломая сдачу. */
function draftLater(submissionId: string) {
  after(async () => {
    try {
      await requestSubmissionDraft(submissionId);
    } catch (e) {
      console.error("[classroom] requestSubmissionDraft", e);
    }
  });
}

export async function submitWriting(slug: string, assignmentId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const found = await studentAssignment(ctx, assignmentId);
  if (!found) return fail("Задание не найдено");
  const { kind } = found.assignment;
  if (kind !== "writing_task1" && kind !== "writing_task2") return fail("Это задание сдаётся иначе");

  const text = str(fd, "text");
  if (!text) return fail("Работа пустая");
  if (text.length > 30000) return fail("Слишком длинный текст");
  const min = MIN_WORDS[kind] ?? 0;
  if (countWords(text) < Math.round(min * 0.5)) return fail(`Слишком коротко: нужно от ${min} слов`);

  const prev = await db.query.submission.findFirst({
    where: and(eq(submission.assignmentId, assignmentId), eq(submission.studentId, ctx.user.id)),
  });
  if (prev && prev.status !== "submitted") return fail("Работа уже на проверке — изменить её нельзя");

  const [row] = await db
    .insert(submission)
    .values({ schoolId: ctx.school.id, assignmentId, studentId: ctx.user.id, text, status: "submitted" })
    .onConflictDoUpdate({
      target: [submission.assignmentId, submission.studentId],
      set: { text, status: "submitted", submittedAt: new Date() },
    })
    .returning({ id: submission.id });
  draftLater(row.id);
  refresh();
  return { ok: true, message: "Сдано. Преподаватель проверит работу." };
}

/* ── Настройки школы ────────────────────────────────────────────── */

const settingsSchema = z.object({
  name: z.string().min(2, "Название — от 2 символов").max(80),
  city: z.string().max(60),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Цвет — в формате #2440ff"),
  logoUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Ссылка на логотип должна начинаться с https://" })]),
});

export async function updateSettings(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const parsed = settingsSchema.safeParse({
    name: str(fd, "name"),
    city: str(fd, "city"),
    brandColor: str(fd, "brandColor"),
    logoUrl: str(fd, "logoUrl"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте поля");
  const v = parsed.data;
  await db
    .update(school)
    .set({ name: v.name, city: v.city || null, brandColor: v.brandColor.toLowerCase(), logoUrl: v.logoUrl || null })
    .where(eq(school.id, ctx.school.id));
  refresh();
  return { ok: true, message: "Сохранено" };
}

