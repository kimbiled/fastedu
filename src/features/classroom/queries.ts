import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lt, notExists, or, sql } from "drizzle-orm";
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
  submission,
  test,
  testAttempt,
  user,
  type FeedbackBody,
} from "@/lib/db/schema";
import type { SchoolContext } from "@/lib/tenant";
import { childIds, isAdmin, teacherStudentIds, visibleGroupIds } from "./access";
import { addDays, startOfLocalDay, startOfLocalWeek } from "./time";

const DAY30 = () => addDays(new Date(), -30);

/* ── Группы ──────────────────────────────────────────────────────── */

export async function listGroups(ctx: SchoolContext) {
  const ids = await visibleGroupIds(ctx);
  if (ids !== "all" && ids.length === 0) return [];
  const now = new Date();
  const rows = await db
    .select({
      group,
      teacherName: user.name,
      students: sql<number>`(select count(*)::int from ${groupMember} where ${groupMember.groupId} = ${group.id})`,
      nextLesson: sql<string | null>`(select min(${lesson.startsAt}) from ${lesson} where ${lesson.groupId} = ${group.id} and ${lesson.startsAt} >= ${now.toISOString()})`,
    })
    .from(group)
    .leftJoin(user, eq(user.id, group.teacherId))
    .where(and(eq(group.schoolId, ctx.school.id), eq(group.archived, false), ids === "all" ? undefined : inArray(group.id, ids)))
    .orderBy(asc(group.name));
  return rows.map((r) => ({ ...r, nextLesson: r.nextLesson ? new Date(r.nextLesson) : null }));
}

/** Сотрудники, которых можно назначить преподавателем группы. */
export async function listStaff(schoolId: string) {
  return db
    .select({ id: user.id, name: user.name, role: membership.role })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.schoolId, schoolId), inArray(membership.role, ["teacher", "admin", "owner"])))
    .orderBy(asc(user.name));
}

export async function listSchoolStudents(schoolId: string) {
  return db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.schoolId, schoolId), eq(membership.role, "student")))
    .orderBy(asc(user.name));
}

export async function groupRoster(groupId: string) {
  return db
    .select({ id: user.id, name: user.name, email: user.email, phone: user.phoneNumber, joinedAt: groupMember.joinedAt })
    .from(groupMember)
    .innerJoin(user, eq(user.id, groupMember.studentId))
    .where(eq(groupMember.groupId, groupId))
    .orderBy(asc(user.name));
}

export async function groupLessons(groupId: string) {
  const from = addDays(startOfLocalDay(), -28);
  return db
    .select({
      lesson,
      marked: sql<number>`(select count(*)::int from ${attendance} where ${attendance.lessonId} = ${lesson.id})`,
    })
    .from(lesson)
    .where(and(eq(lesson.groupId, groupId), gte(lesson.startsAt, from)))
    .orderBy(asc(lesson.startsAt))
    .limit(60);
}

export async function lessonAttendance(lessonId: string) {
  return db.select({ studentId: attendance.studentId, status: attendance.status }).from(attendance).where(eq(attendance.lessonId, lessonId));
}

export async function groupAssignments(groupId: string) {
  return db
    .select({ assignment, testTitle: test.title })
    .from(assignment)
    .leftJoin(test, eq(test.id, assignment.testId))
    .where(eq(assignment.groupId, groupId))
    .orderBy(desc(assignment.createdAt));
}

/** Сдачи по заданиям группы + id черновика/проверки для ссылки на /review. */
export async function groupSubmissions(groupId: string) {
  return db
    .select({
      assignmentId: submission.assignmentId,
      studentId: submission.studentId,
      status: submission.status,
      submissionId: submission.id,
      feedbackId: sql<string | null>`(select ${feedback.id} from ${feedback} where ${feedback.submissionId} = ${submission.id} order by ${feedback.createdAt} desc limit 1)`,
    })
    .from(submission)
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(eq(assignment.groupId, groupId));
}

/** Тесты, доступные школе: общий банк + свои. */
export async function availableTests(schoolId: string) {
  return db
    .select({ id: test.id, title: test.title, exam: test.exam, isDemo: test.isDemo })
    .from(test)
    .where(and(eq(test.published, true), or(isNull(test.schoolId), eq(test.schoolId, schoolId))))
    .orderBy(asc(test.title));
}

/* ── Дашборды ────────────────────────────────────────────────────── */

export async function schoolStats(ctx: SchoolContext) {
  const sid = ctx.school.id;
  const [[students], [groups], [att], queue] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(membership).where(and(eq(membership.schoolId, sid), eq(membership.role, "student"))),
    db.select({ n: sql<number>`count(*)::int` }).from(group).where(and(eq(group.schoolId, sid), eq(group.archived, false))),
    db
      .select({
        total: sql<number>`count(*)::int`,
        came: sql<number>`count(*) filter (where ${attendance.status} in ('present','late'))::int`,
      })
      .from(attendance)
      .innerJoin(lesson, eq(lesson.id, attendance.lessonId))
      .where(and(eq(lesson.schoolId, sid), gte(lesson.startsAt, DAY30()))),
    reviewQueueCount(ctx),
  ]);
  return { students: students.n, groups: groups.n, attendance: att, queue };
}

/** Уроки групп преподавателя (админ — все) с понедельника по воскресенье. */
export async function weekLessons(ctx: SchoolContext) {
  const ids = await visibleGroupIds(ctx);
  if (ids !== "all" && ids.length === 0) return [];
  const from = startOfLocalWeek();
  return db
    .select({
      lesson,
      groupName: group.name,
      marked: sql<number>`(select count(*)::int from ${attendance} where ${attendance.lessonId} = ${lesson.id})`,
      students: sql<number>`(select count(*)::int from ${groupMember} where ${groupMember.groupId} = ${group.id})`,
    })
    .from(lesson)
    .innerJoin(group, eq(group.id, lesson.groupId))
    .where(
      and(
        eq(lesson.schoolId, ctx.school.id),
        gte(lesson.startsAt, from),
        lt(lesson.startsAt, addDays(from, 7)),
        ids === "all" ? undefined : inArray(lesson.groupId, ids),
      ),
    )
    .orderBy(asc(lesson.startsAt));
}

/* ── Очередь проверки ───────────────────────────────────────────── */

const QUEUE_STATUSES = ["draft", "pending", "failed"] as const;
const GRADABLE = ["writing_task1", "writing_task2", "speaking"] as const;

async function queueScope(ctx: SchoolContext) {
  const groups = await visibleGroupIds(ctx);
  const students: string[] | "all" = groups === "all" ? "all" : await teacherStudentIds(ctx);
  return { groups, students };
}

export async function reviewQueue(ctx: SchoolContext) {
  const sid = ctx.school.id;
  const { groups, students } = await queueScope(ctx);

  const fromSubmissions = groups === "all" || groups.length
    ? await db
        .select({
          feedback: { id: feedback.id, status: feedback.status, source: feedback.source, error: feedback.error, createdAt: feedback.createdAt },
          studentName: user.name,
          title: assignment.title,
          kind: assignment.kind,
          groupName: group.name,
        })
        .from(feedback)
        .innerJoin(submission, eq(submission.id, feedback.submissionId))
        .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
        .innerJoin(group, eq(group.id, assignment.groupId))
        .innerJoin(user, eq(user.id, submission.studentId))
        .where(
          and(
            eq(feedback.schoolId, sid),
            eq(group.schoolId, sid),
            inArray(feedback.status, [...QUEUE_STATUSES]),
            groups === "all" ? undefined : inArray(group.id, groups),
          ),
        )
        .orderBy(asc(feedback.createdAt))
    : [];

  const fromAttempts = students === "all" || students.length
    ? await db
        .select({
          feedback: { id: feedback.id, status: feedback.status, source: feedback.source, error: feedback.error, createdAt: feedback.createdAt, target: feedback.target },
          studentName: user.name,
          title: test.title,
        })
        .from(feedback)
        .innerJoin(testAttempt, eq(testAttempt.id, feedback.attemptId))
        .innerJoin(test, eq(test.id, testAttempt.testId))
        .innerJoin(user, eq(user.id, testAttempt.userId))
        .where(
          and(
            eq(feedback.schoolId, sid),
            isNull(feedback.submissionId),
            inArray(feedback.status, [...QUEUE_STATUSES]),
            students === "all" ? undefined : inArray(testAttempt.userId, students),
          ),
        )
        .orderBy(asc(feedback.createdAt))
    : [];

  const waiting = groups === "all" || groups.length
    ? await db
        .select({
          submissionId: submission.id,
          submittedAt: submission.submittedAt,
          studentName: user.name,
          title: assignment.title,
          kind: assignment.kind,
          groupName: group.name,
        })
        .from(submission)
        .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
        .innerJoin(group, eq(group.id, assignment.groupId))
        .innerJoin(user, eq(user.id, submission.studentId))
        .where(
          and(
            eq(submission.schoolId, sid),
            eq(group.schoolId, sid),
            eq(submission.status, "submitted"),
            inArray(assignment.kind, [...GRADABLE]),
            notExists(db.select({ x: sql`1` }).from(feedback).where(eq(feedback.submissionId, submission.id))),
            groups === "all" ? undefined : inArray(group.id, groups),
          ),
        )
        .orderBy(asc(submission.submittedAt))
    : [];

  return { fromSubmissions, fromAttempts, waiting };
}

export async function reviewQueueCount(ctx: SchoolContext) {
  const q = await reviewQueue(ctx);
  return q.fromSubmissions.length + q.fromAttempts.length + q.waiting.length;
}

/* ── Ученик: обзор, домашка, проверки ───────────────────────────── */

export async function studentGroups(schoolId: string, studentId: string) {
  return db
    .select({ group })
    .from(groupMember)
    .innerJoin(group, eq(group.id, groupMember.groupId))
    .where(and(eq(groupMember.studentId, studentId), eq(group.schoolId, schoolId), eq(group.archived, false)));
}

export async function nextLessonFor(schoolId: string, studentId: string) {
  const [row] = await db
    .select({ lesson, groupName: group.name, meetingUrl: group.meetingUrl })
    .from(lesson)
    .innerJoin(group, eq(group.id, lesson.groupId))
    .innerJoin(groupMember, and(eq(groupMember.groupId, group.id), eq(groupMember.studentId, studentId)))
    .where(and(eq(lesson.schoolId, schoolId), gte(lesson.startsAt, addDays(new Date(), -1 / 24))))
    .orderBy(asc(lesson.startsAt))
    .limit(1);
  return row ?? null;
}

export async function attendanceStats(schoolId: string, studentId: string, since?: Date) {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      came: sql<number>`count(*) filter (where ${attendance.status} in ('present','late'))::int`,
      absent: sql<number>`count(*) filter (where ${attendance.status} = 'absent')::int`,
      late: sql<number>`count(*) filter (where ${attendance.status} = 'late')::int`,
      excused: sql<number>`count(*) filter (where ${attendance.status} = 'excused')::int`,
    })
    .from(attendance)
    .innerJoin(lesson, eq(lesson.id, attendance.lessonId))
    .where(and(eq(attendance.studentId, studentId), eq(lesson.schoolId, schoolId), since ? gte(lesson.startsAt, since) : undefined));
  return row;
}

/** Домашка ученика по всем его группам со статусом сдачи. */
export async function studentHomework(schoolId: string, studentId: string) {
  return db
    .select({
      assignment,
      groupName: group.name,
      submission: { id: submission.id, status: submission.status, submittedAt: submission.submittedAt },
      published: sql<boolean>`exists(select 1 from ${feedback} where ${feedback.submissionId} = ${submission.id} and ${feedback.status} = 'published')`,
    })
    .from(assignment)
    .innerJoin(group, eq(group.id, assignment.groupId))
    .innerJoin(groupMember, and(eq(groupMember.groupId, group.id), eq(groupMember.studentId, studentId)))
    .leftJoin(submission, and(eq(submission.assignmentId, assignment.id), eq(submission.studentId, studentId)))
    .where(and(eq(assignment.schoolId, schoolId), eq(group.schoolId, schoolId)))
    .orderBy(sql`${assignment.dueAt} desc nulls last`, desc(assignment.createdAt));
}

/** «writing.W2» → «Writing», «speaking.P1» → «Speaking». */
export function targetLabel(target: string | null) {
  const section = (target ?? "").split(".")[0];
  return section === "speaking" ? "Speaking" : section === "writing" ? "Writing" : "Пробный тест";
}

export type PublishedFeedback = {
  id: string;
  publishedAt: Date | null;
  createdAt: Date;
  title: string;
  kind: string;
  body: FeedbackBody | null;
  href: string | null;
};

/** Только опубликованные проверки ученика: домашка + пробные тесты. */
export async function publishedFeedback(schoolId: string, studentId: string, limit = 50): Promise<PublishedFeedback[]> {
  const [hw, mock] = await Promise.all([
    db
      .select({ fb: feedback, title: assignment.title, kind: assignment.kind, assignmentId: assignment.id })
      .from(feedback)
      .innerJoin(submission, eq(submission.id, feedback.submissionId))
      .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
      .where(and(eq(feedback.schoolId, schoolId), eq(submission.studentId, studentId), eq(feedback.status, "published")))
      .orderBy(desc(feedback.publishedAt))
      .limit(limit),
    db
      .select({ fb: feedback, title: test.title })
      .from(feedback)
      .innerJoin(testAttempt, eq(testAttempt.id, feedback.attemptId))
      .innerJoin(test, eq(test.id, testAttempt.testId))
      .where(and(eq(feedback.schoolId, schoolId), eq(testAttempt.userId, studentId), eq(feedback.status, "published")))
      .orderBy(desc(feedback.publishedAt))
      .limit(limit),
  ]);
  const rows: PublishedFeedback[] = [
    ...hw.map((r) => ({
      id: r.fb.id,
      publishedAt: r.fb.publishedAt,
      createdAt: r.fb.createdAt,
      title: r.title,
      kind: r.kind as string,
      body: r.fb.body,
      href: `/homework/${r.assignmentId}`,
    })),
    ...mock.map((r) => ({
      id: r.fb.id,
      publishedAt: r.fb.publishedAt,
      createdAt: r.fb.createdAt,
      title: `${r.title} · ${targetLabel(r.fb.target)}`,
      kind: r.fb.target?.startsWith("speaking") ? "speaking" : "writing",
      body: r.fb.body,
      href: null,
    })),
  ];
  return rows
    .sort((a, b) => (b.publishedAt ?? b.createdAt).getTime() - (a.publishedAt ?? a.createdAt).getTime())
    .slice(0, limit);
}

/** Сводка по ученику для главной ученика и родителя. */
export async function studentSummary(schoolId: string, studentId: string) {
  const [att30, homework, feedbacks, next] = await Promise.all([
    attendanceStats(schoolId, studentId, DAY30()),
    studentHomework(schoolId, studentId),
    publishedFeedback(schoolId, studentId, 1),
    nextLessonFor(schoolId, studentId),
  ]);
  const now = Date.now();
  const open = homework.filter((h) => !h.submission?.id);
  const overdue = open.filter((h) => h.assignment.dueAt && h.assignment.dueAt.getTime() < now);
  return {
    att30,
    homework: {
      total: homework.length,
      done: homework.length - open.length,
      open: open.filter((h) => !h.assignment.dueAt || h.assignment.dueAt.getTime() >= now),
      overdue,
    },
    latestFeedback: feedbacks[0] ?? null,
    next,
  };
}

/** Попытки пробных тестов ученика. */
export async function studentAttempts(studentId: string, schoolId: string) {
  return db
    .select({
      id: testAttempt.id,
      testId: testAttempt.testId,
      title: test.title,
      status: testAttempt.status,
      scores: testAttempt.scores,
      startedAt: testAttempt.startedAt,
      submittedAt: testAttempt.submittedAt,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(and(eq(testAttempt.userId, studentId), or(isNull(testAttempt.schoolId), eq(testAttempt.schoolId, schoolId))))
    .orderBy(desc(testAttempt.startedAt))
    .limit(30);
}

/* ── Люди ────────────────────────────────────────────────────────── */

export async function schoolMembers(schoolId: string) {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phoneNumber,
      role: membership.role,
      joinedAt: membership.createdAt,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.schoolId, schoolId))
    .orderBy(asc(user.name));
}

export async function schoolParentLinks(schoolId: string) {
  return db
    .select({ parentId: parentLink.parentUserId, studentId: parentLink.studentUserId })
    .from(parentLink)
    .where(eq(parentLink.schoolId, schoolId));
}

/** Дети родителя с именами. */
export async function childrenOf(ctx: SchoolContext) {
  const ids = await childIds(ctx);
  if (!ids.length) return [];
  return db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, ids)).orderBy(asc(user.name));
}

/** Ученики, по которым смотрящий может запросить отчёт. */
export async function reportableStudents(ctx: SchoolContext) {
  if (isAdmin(ctx.role)) return (await listSchoolStudents(ctx.school.id)).map(({ id, name }) => ({ id, name }));
  if (ctx.role === "parent") return childrenOf(ctx);
  return [];
}


/** Действующие приглашения: не использованы и не истекли. */
export async function activeInvites(schoolId: string) {
  const rows = await db
    .select({
      id: invite.id,
      code: invite.code,
      role: invite.role,
      groupId: invite.groupId,
      studentUserId: invite.studentUserId,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    })
    .from(invite)
    .where(and(eq(invite.schoolId, schoolId), isNull(invite.usedBy), or(isNull(invite.expiresAt), gte(invite.expiresAt, new Date()))))
    .orderBy(desc(invite.createdAt));
  return rows;
}
