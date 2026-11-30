"use server";

/**
 * Server actions живого Speaking. Каждое заново проверяет доступ (requireSchoolAccess)
 * и school_id слота. Запись атомарна: слот занимается условным UPDATE … WHERE status='open',
 * право на Speaking — под блокировкой заказов ученика, поэтому двойной записи не бывает.
 */
import { and, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { examinerSlot, order, type FeedbackBody } from "@/lib/db/schema";
import { ADMINS, getMembership, requireSchoolAccess, STAFF } from "@/lib/tenant";
import { clampCriterion, overallFromCriteria } from "@/features/grading/bands";
import { parseLocalInput } from "@/features/classroom/time";
import { PRODUCT, SPEAKING_PRODUCTS } from "@/features/commerce/products";
import { speakingEntitlements } from "./entitlement";
import { BOOK_LEAD_MIN, CANCEL_HOURS, SLOT_MINUTES, SPEAKING_CRITERIA } from "./rules";

export type FormState = { ok?: boolean; error?: string; message?: string } | null;

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};

const isAdmin = (role: string) => role === "owner" || role === "admin";

/* ── Слоты (сотрудники) ──────────────────────────────────────────── */

const urlSchema = z.url({ protocol: /^https$/, error: "Ссылка на видеовстречу должна начинаться с https://" });

export async function createSlot(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const startsAt = parseLocalInput(str(fd, "startsAt"));
  if (!startsAt) return { error: "Укажите дату и время" };
  if (startsAt.getTime() < Date.now() + 15 * 60_000) return { error: "Слот — не раньше чем через 15 минут" };
  if (startsAt.getTime() > Date.now() + 120 * 864e5) return { error: "Слот — не дальше чем через 120 дней" };
  const url = urlSchema.safeParse(str(fd, "meetingUrl"));
  if (!url.success) return { error: url.error.issues[0]?.message ?? "Проверьте ссылку" };

  // Экзаменатора выбирает админ; преподаватель открывает слоты только себе.
  let examinerId = ctx.user.id;
  const chosen = str(fd, "examinerId");
  if (chosen && chosen !== ctx.user.id) {
    if (!isAdmin(ctx.role)) return { error: "Преподаватель открывает слоты только себе" };
    const m = await getMembership(ctx.school.id, chosen);
    if (!m || !STAFF.includes(m.role)) return { error: "Экзаменатор не найден в школе" };
    examinerId = chosen;
  }

  const end = new Date(startsAt.getTime() + SLOT_MINUTES * 60_000);
  const clash = await db.query.examinerSlot.findFirst({
    where: and(
      eq(examinerSlot.examinerId, examinerId),
      ne(examinerSlot.status, "cancelled"),
      lt(examinerSlot.startsAt, end),
      sql`${examinerSlot.startsAt} + make_interval(mins => ${examinerSlot.durationMin}) > ${startsAt.toISOString()}::timestamptz`,
    ),
    columns: { id: true },
  });
  if (clash) return { error: "У экзаменатора уже есть слот в это время" };

  await db.insert(examinerSlot).values({
    schoolId: ctx.school.id,
    examinerId,
    startsAt,
    durationMin: SLOT_MINUTES,
    meetingUrl: url.data,
  });
  refresh();
  return { ok: true, message: "Слот открыт" };
}

/** Слот, которым может распоряжаться сотрудник: свой или (админ) любой в школе. */
async function staffSlot(slug: string, slotId: string) {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const s = await db.query.examinerSlot.findFirst({
    where: and(eq(examinerSlot.id, slotId), eq(examinerSlot.schoolId, ctx.school.id)),
  });
  if (!s || (s.examinerId !== ctx.user.id && !isAdmin(ctx.role))) return { ctx, slot: null };
  return { ctx, slot: s };
}

/** Отмена слота школой. Если ученик был записан, его право освобождается (отменённый слот его не тратит). */
export async function cancelSlot(slug: string, slotId: string) {
  const { ctx, slot } = await staffSlot(slug, slotId);
  if (!slot) return;
  await db
    .update(examinerSlot)
    .set({ status: "cancelled" })
    .where(and(eq(examinerSlot.id, slot.id), eq(examinerSlot.schoolId, ctx.school.id), inArray(examinerSlot.status, ["open", "booked"])));
  refresh();
}

const band = z.coerce.number().min(0).max(9);

/** Оценка после сессии: FC/LR/GRA/P, итог — по правилам округления IELTS (bands.ts). */
export async function saveResult(slug: string, slotId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const { ctx, slot } = await staffSlot(slug, slotId);
  if (!slot) return { error: "Слот не найден" };
  if (!slot.bookedBy || !["booked", "done"].includes(slot.status)) return { error: "На этот слот никто не записан" };
  if (slot.startsAt.getTime() > Date.now()) return { error: "Оценку можно выставить после начала сессии" };
  const criteria: Record<string, number> = {};
  for (const c of SPEAKING_CRITERIA) {
    const raw = str(fd, c.key);
    const r = band.safeParse(raw);
    if (!raw || !r.success) return { error: `${c.key}: балл от 0 до 9` };
    criteria[c.key] = clampCriterion(r.data);
  }
  const comment = str(fd, "comment");
  if (comment.length > 2000) return { error: "Комментарий — до 2000 символов" };
  const body: FeedbackBody = {
    criteria,
    overall: overallFromCriteria(criteria),
    summary: comment,
    strengths: [],
    improvements: [],
    comments: [],
  };
  await db
    .update(examinerSlot)
    .set({ status: "done", result: body })
    .where(and(eq(examinerSlot.id, slot.id), eq(examinerSlot.schoolId, ctx.school.id)));
  refresh();
  return { ok: true, message: `Оценка сохранена: ${body.overall.toFixed(1)}. Ученик видит её в разделе «Живой Speaking».` };
}

export async function markNoShow(slug: string, slotId: string) {
  const { ctx, slot } = await staffSlot(slug, slotId);
  if (!slot || slot.status !== "booked" || slot.startsAt.getTime() > Date.now()) return;
  await db
    .update(examinerSlot)
    .set({ status: "no_show" })
    .where(and(eq(examinerSlot.id, slot.id), eq(examinerSlot.schoolId, ctx.school.id), eq(examinerSlot.status, "booked")));
  refresh();
}

/* ── Право на Speaking от школы (владелец/админ) ─────────────────── */

export async function grantSpeaking(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const studentId = str(fd, "studentId");
  const m = studentId ? await getMembership(ctx.school.id, studentId) : null;
  if (!m || m.role !== "student") return { error: "Выберите ученика школы" };
  const note = str(fd, "note").replace(/\s+/g, " ").slice(0, 160);
  const now = new Date();
  await db.insert(order).values({
    userId: studentId,
    schoolId: ctx.school.id,
    product: PRODUCT.speakingGrant,
    amountKzt: 0,
    status: "paid",
    provider: "manual",
    externalId: `grant:${ctx.user.id}:${now.toISOString()}${note ? `:${note}` : ""}`,
    schoolShareKzt: 0,
    platformFeeKzt: 0,
    paidAt: now,
  });
  refresh();
  return { ok: true, message: "Право на живой Speaking выдано" };
}

/* ── Запись ученика ──────────────────────────────────────────────── */

class Refused extends Error {}

export async function bookSlot(slug: string, slotId: string): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const userId = ctx.user.id;
  try {
    await db.transaction(async (tx) => {
      // Блокируем заказы-права ученика: параллельные записи одного ученика идут по очереди.
      await tx
        .select({ id: order.id })
        .from(order)
        .where(and(eq(order.schoolId, ctx.school.id), eq(order.userId, userId), eq(order.status, "paid"), inArray(order.product, SPEAKING_PRODUCTS)))
        .for("update");
      const ent = await speakingEntitlements(ctx.school.id, userId, tx);
      const orderId = ent.free[0];
      if (!orderId) throw new Refused("Нет права на живой Speaking: его дают пробник с живым Speaking на витрине школы или сама школа.");
      const taken = await tx
        .update(examinerSlot)
        .set({ status: "booked", bookedBy: userId, bookedAt: new Date(), orderId })
        .where(
          and(
            eq(examinerSlot.id, slotId),
            eq(examinerSlot.schoolId, ctx.school.id),
            eq(examinerSlot.status, "open"),
            gt(examinerSlot.startsAt, sql`now() + make_interval(mins => ${BOOK_LEAD_MIN})`),
          ),
        )
        .returning({ id: examinerSlot.id });
      if (!taken.length) throw new Refused("Этот слот уже заняли или запись на него закрыта. Выберите другой.");
    });
  } catch (e) {
    if (e instanceof Refused) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: true, message: "Вы записаны. Ссылка на встречу — в разделе «Мои записи»." };
}

/** Отмена записи учеником — не позже чем за 12 часов. Слот снова свободен, право возвращается. */
export async function cancelBooking(slug: string, slotId: string): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const done = await db
    .update(examinerSlot)
    .set({ status: "open", bookedBy: null, bookedAt: null, orderId: null })
    .where(
      and(
        eq(examinerSlot.id, slotId),
        eq(examinerSlot.schoolId, ctx.school.id),
        eq(examinerSlot.bookedBy, ctx.user.id),
        eq(examinerSlot.status, "booked"),
        gt(examinerSlot.startsAt, sql`now() + make_interval(hours => ${CANCEL_HOURS})`),
      ),
    )
    .returning({ id: examinerSlot.id });
  if (!done.length) return { error: `Отменить можно не позже чем за ${CANCEL_HOURS} часов до начала. Напишите школе.` };
  refresh();
  return { ok: true, message: "Запись отменена, право на Speaking снова доступно" };
}
