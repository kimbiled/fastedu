import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/lib/db";
import { examinerSlot, membership, order, user } from "@/lib/db/schema";
import type { SchoolContext } from "@/lib/tenant";
import { SPEAKING_PRODUCTS } from "@/features/commerce/products";
import { BOOK_LEAD_MIN } from "./rules";

const examiner = alias(user, "examiner");
const student = alias(user, "student");

const slotCols = {
  id: examinerSlot.id,
  startsAt: examinerSlot.startsAt,
  durationMin: examinerSlot.durationMin,
  meetingUrl: examinerSlot.meetingUrl,
  status: examinerSlot.status,
  examinerId: examinerSlot.examinerId,
  examinerName: examiner.name,
  bookedBy: examinerSlot.bookedBy,
  studentName: student.name,
  bookedAt: examinerSlot.bookedAt,
  result: examinerSlot.result,
};

/**
 * Слоты для сотрудника: владелец/админ — все слоты школы, преподаватель — свои.
 * Прошедшие без оценки остаются в списке, пока по ним не выставлена оценка.
 */
export async function staffSlots(ctx: SchoolContext, now: Date) {
  const admin = ctx.role === "owner" || ctx.role === "admin";
  const weekAgo = new Date(now.getTime() - 7 * 864e5);
  return db
    .select(slotCols)
    .from(examinerSlot)
    .innerJoin(examiner, eq(examiner.id, examinerSlot.examinerId))
    .leftJoin(student, eq(student.id, examinerSlot.bookedBy))
    .where(
      and(
        eq(examinerSlot.schoolId, ctx.school.id),
        admin ? undefined : eq(examinerSlot.examinerId, ctx.user.id),
        or(gte(examinerSlot.startsAt, weekAgo), eq(examinerSlot.status, "booked")),
      ),
    )
    .orderBy(asc(examinerSlot.startsAt))
    .limit(200);
}

/** Свободные слоты школы, на которые ещё можно записаться. */
export async function openSlots(schoolId: string, now: Date) {
  return db
    .select(slotCols)
    .from(examinerSlot)
    .innerJoin(examiner, eq(examiner.id, examinerSlot.examinerId))
    .leftJoin(student, eq(student.id, examinerSlot.bookedBy))
    .where(
      and(
        eq(examinerSlot.schoolId, schoolId),
        eq(examinerSlot.status, "open"),
        gt(examinerSlot.startsAt, new Date(now.getTime() + BOOK_LEAD_MIN * 60_000)),
      ),
    )
    .orderBy(asc(examinerSlot.startsAt))
    .limit(60);
}

/** Записи ученика в этой школе (кроме свободных). */
export async function studentSlots(schoolId: string, userId: string) {
  return db
    .select(slotCols)
    .from(examinerSlot)
    .innerJoin(examiner, eq(examiner.id, examinerSlot.examinerId))
    .leftJoin(student, eq(student.id, examinerSlot.bookedBy))
    .where(and(eq(examinerSlot.schoolId, schoolId), eq(examinerSlot.bookedBy, userId), ne(examinerSlot.status, "open")))
    .orderBy(desc(examinerSlot.startsAt))
    .limit(50);
}

export async function slotById(schoolId: string, slotId: string) {
  if (!slotId || slotId.length > 64) return null;
  const [row] = await db
    .select(slotCols)
    .from(examinerSlot)
    .innerJoin(examiner, eq(examiner.id, examinerSlot.examinerId))
    .leftJoin(student, eq(student.id, examinerSlot.bookedBy))
    .where(and(eq(examinerSlot.id, slotId), eq(examinerSlot.schoolId, schoolId)));
  return row ?? null;
}

/** Сотрудники школы, которые могут вести Speaking (для выбора экзаменатора админом). */
export async function schoolStaff(schoolId: string) {
  return db
    .select({ id: user.id, name: user.name, role: membership.role })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.schoolId, schoolId), inArray(membership.role, ["owner", "admin", "teacher"])))
    .orderBy(user.name);
}

export async function schoolStudents(schoolId: string) {
  return db
    .select({ id: user.id, name: user.name })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.schoolId, schoolId), eq(membership.role, "student")))
    .orderBy(user.name);
}

/** Выданные и купленные права на живой Speaking (для админа): последние 50. */
export async function recentEntitlements(schoolId: string) {
  return db
    .select({ id: order.id, product: order.product, paidAt: order.paidAt, studentName: user.name, externalId: order.externalId })
    .from(order)
    .innerJoin(user, eq(user.id, order.userId))
    .where(and(eq(order.schoolId, schoolId), eq(order.status, "paid"), inArray(order.product, SPEAKING_PRODUCTS)))
    .orderBy(desc(order.paidAt))
    .limit(50);
}
