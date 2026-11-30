import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { forbidden, notFound } from "next/navigation";
import { db } from "@/lib/db";
import { schoolUrl } from "@/config/platform";
import { assignment, group, groupMember, membership, test, testAttempt, testCredit, user, type Role, type SchoolRow } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { getMembership, requireSchoolAccess, STAFF } from "@/lib/tenant";
import type { AttemptRow, TestRowT } from "./engine";

/**
 * Где открыт тренажёр: корневой домен (B2C, /mock) или кабинет школы (/tests).
 * Один движок — два дерева маршрутов; ссылки строятся от ctx.base.
 */
export type MockCtx =
  | { kind: "root"; base: "/mock"; userId: string; userName: string; schoolId: null; staff: false }
  | {
      kind: "school";
      base: "/tests";
      userId: string;
      userName: string;
      schoolId: string;
      school: SchoolRow;
      slug: string;
      role: Role;
      staff: boolean;
    };

export const TEST_ROLES: Role[] = ["owner", "admin", "teacher", "student"];

export async function rootCtx(nextPath = "/mock"): Promise<MockCtx> {
  const s = await requireUser(`/login?next=${encodeURIComponent(nextPath)}`);
  return { kind: "root", base: "/mock", userId: s.user.id, userName: s.user.name, schoolId: null, staff: false };
}

export async function schoolCtx(slug: string): Promise<MockCtx> {
  const a = await requireSchoolAccess(slug, TEST_ROLES);
  return {
    kind: "school",
    base: "/tests",
    userId: a.user.id,
    userName: a.user.name,
    schoolId: a.school.id,
    school: a.school,
    slug,
    role: a.role,
    staff: STAFF.includes(a.role),
  };
}

/** Тесты, доступные в этом месте: общий банк + (в школе) собственные тесты школы. */
export async function availableTests(ctx: MockCtx) {
  return db.query.test.findMany({
    where: and(
      eq(test.published, true),
      ctx.schoolId ? or(isNull(test.schoolId), eq(test.schoolId, ctx.schoolId)) : isNull(test.schoolId),
    ),
    orderBy: [test.exam, test.title],
  });
}

export async function getTestFor(ctx: MockCtx, testId: string): Promise<TestRowT> {
  const t = await db.query.test.findFirst({ where: eq(test.id, testId) });
  if (!t || !t.published) notFound();
  if (t.schoolId && t.schoolId !== ctx.schoolId) notFound();
  return t;
}

export async function myAttempts(ctx: MockCtx) {
  return db
    .select({
      id: testAttempt.id,
      testId: testAttempt.testId,
      title: test.title,
      exam: test.exam,
      sections: testAttempt.sections,
      status: testAttempt.status,
      scores: testAttempt.scores,
      startedAt: testAttempt.startedAt,
      submittedAt: testAttempt.submittedAt,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(
      and(
        eq(testAttempt.userId, ctx.userId),
        ctx.schoolId ? eq(testAttempt.schoolId, ctx.schoolId) : isNull(testAttempt.schoolId),
      ),
    )
    .orderBy(desc(testAttempt.startedAt))
    .limit(50);
}

/** Ученики, чьи попытки видит сотрудник: владелец/админ — все ученики школы, преподаватель — ученики своих групп. */
async function visibleStudentIds(ctx: Extract<MockCtx, { kind: "school" }>): Promise<string[] | "all"> {
  if (ctx.role === "owner" || ctx.role === "admin") return "all";
  const rows = await db
    .select({ id: groupMember.studentId })
    .from(groupMember)
    .innerJoin(group, eq(group.id, groupMember.groupId))
    .where(and(eq(group.schoolId, ctx.schoolId), eq(group.teacherId, ctx.userId)));
  return [...new Set(rows.map((r) => r.id))];
}

export async function staffAttempts(ctx: MockCtx) {
  if (ctx.kind !== "school" || !ctx.staff) return [];
  const ids = await visibleStudentIds(ctx);
  if (ids !== "all" && !ids.length) return [];
  return db
    .select({
      id: testAttempt.id,
      title: test.title,
      exam: test.exam,
      student: user.name,
      sections: testAttempt.sections,
      status: testAttempt.status,
      scores: testAttempt.scores,
      startedAt: testAttempt.startedAt,
      submittedAt: testAttempt.submittedAt,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .innerJoin(user, eq(user.id, testAttempt.userId))
    .innerJoin(membership, and(eq(membership.userId, testAttempt.userId), eq(membership.schoolId, ctx.schoolId)))
    .where(
      and(
        eq(testAttempt.schoolId, ctx.schoolId),
        eq(membership.role, "student"),
        ids === "all" ? undefined : inArray(testAttempt.userId, ids),
      ),
    )
    .orderBy(desc(testAttempt.startedAt))
    .limit(100);
}

/**
 * Доступ к попытке: своя (в том же месте — B2C или эта школа) или,
 * для сотрудника школы, попытка ученика этой школы (преподаватель — своих групп).
 * Чужая попытка → 404, чтобы не раскрывать её существование.
 */
export async function attemptFor(ctx: MockCtx, attemptId: string): Promise<{ row: AttemptRow; own: boolean; studentName: string }> {
  const row = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  if (!row) notFound();
  if ((row.schoolId ?? null) !== ctx.schoolId) notFound();
  if (row.userId === ctx.userId) return { row, own: true, studentName: ctx.userName };
  if (ctx.kind !== "school" || !ctx.staff) notFound();
  const m = await getMembership(ctx.schoolId, row.userId);
  if (!m || m.role !== "student") notFound();
  const ids = await visibleStudentIds(ctx);
  if (ids !== "all" && !ids.includes(row.userId)) forbidden();
  const u = await db.query.user.findFirst({ where: eq(user.id, row.userId), columns: { name: true } });
  return { row, own: false, studentName: u?.name ?? "Ученик" };
}

/** Домашка-тест, из которой запускают попытку: своя школа, kind=test, тот же тест, ученик в группе. */
export async function validAssignment(ctx: MockCtx, assignmentId: string | undefined, testId: string) {
  if (!assignmentId || ctx.kind !== "school") return null;
  const a = await db.query.assignment.findFirst({
    where: and(eq(assignment.id, assignmentId), eq(assignment.schoolId, ctx.schoolId)),
  });
  if (!a || a.kind !== "test" || a.testId !== testId) return null;
  const inGroup = await db.query.groupMember.findFirst({
    where: and(eq(groupMember.groupId, a.groupId), eq(groupMember.studentId, ctx.userId)),
  });
  return inGroup ? a : null;
}

/**
 * Разбор попытки по домашке (правильные ответы, объяснения, видео) ученику открывается
 * только после срока сдачи — иначе первый сдавший раздаёт ответы группе.
 * Сотрудники видят всё. Без срока — разбор открыт сразу.
 */
export async function reviewLockedUntil(ctx: MockCtx, row: AttemptRow): Promise<Date | null> {
  if (ctx.kind !== "school" || ctx.staff) return null;
  const assignmentId = (row.state as { assignmentId?: unknown } | null)?.assignmentId;
  if (typeof assignmentId !== "string") return null;
  const a = await db.query.assignment.findFirst({
    where: and(eq(assignment.id, assignmentId), eq(assignment.schoolId, ctx.schoolId)),
    columns: { dueAt: true },
  });
  return a?.dueAt && a.dueAt.getTime() > Date.now() ? a.dueAt : null;
}

/* ── Доступ к платным тестам: план школы или купленный пробник (test_credit) ── */

/**
 * Школа, в магазин которой ведём с корневого /mock (B2C). В конфиге платформы
 * отдельной константы для slug школы-владельца нет — SCHOOL_BRAND только название.
 * Покупка там даёт кредит, привязанный к этой школе: он работает в её кабинете
 * (<slug>.домен/tests), а не на /mock — B2C-кредит (schoolId = null) пока никто не выдаёт.
 */
export const B2C_SHOP_SCHOOL_SLUG = "fast";

export type TestAccess =
  /** demo — демо-тест; plan — сотрудник школы или ученик группы (оплачено планом школы) */
  | { free: true; reason: "demo" | "plan" }
  /** Нужен пробник: credits — сколько доступно для этого экзамена (0 — купить) */
  | { free: false; credits: number; shopUrl: string };

type CreditInfo = { exam: string; remaining: number };
export type AccessContext = { plan: boolean; credits: CreditInfo[]; shopUrl: string };

const creditScope = (ctx: MockCtx) =>
  and(
    eq(testCredit.userId, ctx.userId),
    ctx.schoolId ? eq(testCredit.schoolId, ctx.schoolId) : isNull(testCredit.schoolId),
    gt(testCredit.remaining, 0),
    or(isNull(testCredit.expiresAt), gt(testCredit.expiresAt, sql`now()`)),
  );

/** Покрывает ли план школы: сотрудник или ученик хотя бы одной группы этой школы. */
async function coveredByPlan(ctx: MockCtx): Promise<boolean> {
  if (ctx.kind !== "school") return false;
  if (ctx.staff) return true;
  const [row] = await db
    .select({ id: groupMember.groupId })
    .from(groupMember)
    .innerJoin(group, eq(group.id, groupMember.groupId))
    .where(and(eq(group.schoolId, ctx.schoolId), eq(groupMember.studentId, ctx.userId)))
    .limit(1);
  return Boolean(row);
}

/** Один раз на страницу: план школы и действующие пробники пользователя в этом месте. */
export async function accessContext(ctx: MockCtx): Promise<AccessContext> {
  const shopUrl = ctx.kind === "school" ? "/shop" : schoolUrl(B2C_SHOP_SCHOOL_SLUG, "/shop");
  if (await coveredByPlan(ctx)) return { plan: true, credits: [], shopUrl };
  const credits = await db.select({ exam: testCredit.exam, remaining: testCredit.remaining }).from(testCredit).where(creditScope(ctx));
  return { plan: false, credits, shopUrl };
}

export function accessFor(t: Pick<TestRowT, "isDemo" | "exam">, ac: AccessContext): TestAccess {
  if (t.isDemo) return { free: true, reason: "demo" };
  if (ac.plan) return { free: true, reason: "plan" };
  const credits = ac.credits.filter((c) => c.exam === t.exam || c.exam === "any").reduce((n, c) => n + c.remaining, 0);
  return { free: false, credits, shopUrl: ac.shopUrl };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Списывает один пробник под новую попытку — в транзакции создания попытки.
 * Сначала тот, что истекает раньше (бессрочные — последними). Атомарно:
 * UPDATE … WHERE remaining > 0; строку, которую списывает параллельный запрос, пропускаем.
 * Возвращает id кредита или null, если списывать нечего.
 */
export async function consumeCredit(tx: Tx, ctx: MockCtx, exam: string): Promise<string | null> {
  const pick = tx
    .select({ id: testCredit.id })
    .from(testCredit)
    .where(and(creditScope(ctx), or(eq(testCredit.exam, exam as never), eq(testCredit.exam, "any"))))
    .orderBy(sql`${testCredit.expiresAt} asc nulls last`, asc(testCredit.createdAt))
    .limit(1)
    .for("update", { skipLocked: true });
  const [row] = await tx
    .update(testCredit)
    .set({ remaining: sql`${testCredit.remaining} - 1` })
    .where(and(inArray(testCredit.id, pick), gt(testCredit.remaining, 0)))
    .returning({ id: testCredit.id });
  return row?.id ?? null;
}

/** Проверка перед стартом новой попытки: бесплатно или нужен пробник (списывает движок). */
export async function startAccess(ctx: MockCtx, t: TestRowT): Promise<TestAccess> {
  return accessFor(t, await accessContext(ctx));
}
