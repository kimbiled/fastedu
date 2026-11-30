import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  assignment,
  feedback,
  group,
  groupMember,
  lesson,
  membership,
  parentLink,
  submission,
  testAttempt,
  type Role,
} from "@/lib/db/schema";
import { canViewStudent } from "@/lib/access";
import type { SchoolContext } from "@/lib/tenant";

/**
 * Проверки «можно ли этому человеку трогать этот объект».
 * Каждая функция сначала сверяет school_id, потом роль и связь с группой.
 * Возвращают null, если нельзя: вызывающий решает — notFound() или ошибка формы.
 */

export const isAdmin = (role: Role) => role === "owner" || role === "admin";
export const isStaff = (role: Role) => role === "owner" || role === "admin" || role === "teacher";

type GroupRow = typeof group.$inferSelect;

function staffMayTouch(ctx: SchoolContext, g: GroupRow) {
  return isAdmin(ctx.role) || (ctx.role === "teacher" && g.teacherId === ctx.user.id);
}

/** Группа школы, доступная сотруднику: админу любая, преподавателю — своя. */
export async function staffGroup(ctx: SchoolContext, groupId: string) {
  if (!isStaff(ctx.role)) return null;
  const g = await db.query.group.findFirst({ where: and(eq(group.id, groupId), eq(group.schoolId, ctx.school.id)) });
  return g && staffMayTouch(ctx, g) ? g : null;
}

export async function staffLesson(ctx: SchoolContext, lessonId: string) {
  if (!isStaff(ctx.role)) return null;
  const l = await db.query.lesson.findFirst({ where: and(eq(lesson.id, lessonId), eq(lesson.schoolId, ctx.school.id)) });
  if (!l) return null;
  const g = await staffGroup(ctx, l.groupId);
  return g ? { lesson: l, group: g } : null;
}

/** Группы, которые сотрудник видит: админ — все, преподаватель — свои. */
export async function visibleGroupIds(ctx: SchoolContext): Promise<string[] | "all"> {
  if (isAdmin(ctx.role)) return "all";
  if (ctx.role !== "teacher") return [];
  const rows = await db
    .select({ id: group.id })
    .from(group)
    .where(and(eq(group.schoolId, ctx.school.id), eq(group.teacherId, ctx.user.id)));
  return rows.map((r) => r.id);
}

/** Ученики групп преподавателя (для проверки работ из пробных тестов). */
export async function teacherStudentIds(ctx: SchoolContext) {
  const ids = await visibleGroupIds(ctx);
  if (ids === "all" || ids.length === 0) return [];
  const rows = await db.selectDistinct({ id: groupMember.studentId }).from(groupMember).where(inArray(groupMember.groupId, ids));
  return rows.map((r) => r.id);
}

/** Пользователь — участник этой школы в одной из ролей. */
export async function memberOfSchool(schoolId: string, userId: string, roles?: Role[]) {
  const m = await db.query.membership.findFirst({
    where: and(eq(membership.schoolId, schoolId), eq(membership.userId, userId)),
  });
  if (!m) return null;
  return !roles || roles.includes(m.role) ? m : null;
}

/** Дети родителя в этой школе. */
export async function childIds(ctx: SchoolContext) {
  const rows = await db
    .select({ id: parentLink.studentUserId })
    .from(parentLink)
    .where(and(eq(parentLink.schoolId, ctx.school.id), eq(parentLink.parentUserId, ctx.user.id)));
  return rows.map((r) => r.id);
}

/**
 * Может ли смотрящий видеть данные ученика (отчёты, прогресс).
 * Правило общее для платформы — canViewStudent (src/lib/access.ts); здесь дополнительно
 * требуем, чтобы это был именно ученик школы.
 */
export async function mayViewStudent(ctx: SchoolContext, studentId: string) {
  if (!(await memberOfSchool(ctx.school.id, studentId, ["student"]))) return false;
  return canViewStudent(ctx.user.id, studentId, ctx.school.id);
}

/** Задание из группы ученика (для сдачи домашки). */
export async function studentAssignment(ctx: SchoolContext, assignmentId: string) {
  if (ctx.role !== "student") return null;
  const [row] = await db
    .select({ assignment, group })
    .from(assignment)
    .innerJoin(group, eq(group.id, assignment.groupId))
    .innerJoin(groupMember, and(eq(groupMember.groupId, group.id), eq(groupMember.studentId, ctx.user.id)))
    .where(and(eq(assignment.id, assignmentId), eq(assignment.schoolId, ctx.school.id), eq(group.schoolId, ctx.school.id)))
    .limit(1);
  return row ?? null;
}

/**
 * Проверка для сотрудника: что оценено, чьё это и может ли он это опубликовать.
 * Домашка — по группе задания; пробный тест — по группам, где учится автор попытки.
 */
export async function staffFeedback(ctx: SchoolContext, feedbackId: string) {
  if (!isStaff(ctx.role)) return null;
  const fb = await db.query.feedback.findFirst({
    where: and(eq(feedback.id, feedbackId), eq(feedback.schoolId, ctx.school.id)),
  });
  if (!fb) return null;

  if (fb.submissionId) {
    const [row] = await db
      .select({ submission, assignment, group })
      .from(submission)
      .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
      .innerJoin(group, eq(group.id, assignment.groupId))
      .where(and(eq(submission.id, fb.submissionId), eq(submission.schoolId, ctx.school.id), eq(group.schoolId, ctx.school.id)))
      .limit(1);
    if (!row || !staffMayTouch(ctx, row.group)) return null;
    return { feedback: fb, studentId: row.submission.studentId, ...row, attempt: null };
  }

  if (fb.attemptId) {
    const attempt = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, fb.attemptId) });
    if (!attempt) return null;
    if (attempt.schoolId && attempt.schoolId !== ctx.school.id) return null;
    if (!(await memberOfSchool(ctx.school.id, attempt.userId, ["student"]))) return null;
    if (!isAdmin(ctx.role) && !(await teacherStudentIds(ctx)).includes(attempt.userId)) return null;
    return { feedback: fb, studentId: attempt.userId, submission: null, assignment: null, group: null, attempt };
  }
  return null;
}
