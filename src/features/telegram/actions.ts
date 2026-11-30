"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { consent, telegramLink, user } from "@/lib/db/schema";
import { requireSchoolAccess } from "@/lib/tenant";
import { CONSENT_VERSION } from "@/config/platform";
import { isMinor } from "@/features/auth/server";
import { issueLinkCode } from "./core";

export type TgFormState = { ok?: boolean; error?: string; message?: string; code?: string; expiresAt?: string } | null;

const refresh = (slug: string) => revalidatePath(`/s/${slug}/settings/messages`);

/** Одноразовый код привязки (15 минут). Только ученик — для себя. */
export async function createTelegramCode(slug: string): Promise<TgFormState> {
  const { user: me } = await requireSchoolAccess(slug, ["student"]);
  const { code, expiresAt } = await issueLinkCode(me.id);
  return { ok: true, code, expiresAt: expiresAt.toISOString() };
}

export async function setDailySpeaking(slug: string, on: boolean): Promise<void> {
  const { user: me } = await requireSchoolAccess(slug, ["student"]);
  await db.update(telegramLink).set({ dailySpeaking: on }).where(eq(telegramLink.userId, me.id));
  refresh(slug);
}

export async function unlinkTelegram(slug: string): Promise<void> {
  const { user: me } = await requireSchoolAccess(slug, ["student"]);
  await db.update(telegramLink).set({ chatId: null, linkCode: null, linkCodeExpiresAt: null, linkedAt: null }).where(eq(telegramLink.userId, me.id));
  refresh(slug);
}

/**
 * Согласие ученика на передачу записей в AI за пределами РК (тот же текст и версия,
 * что при регистрации). Несовершеннолетний сам его не даёт — нужно согласие родителя
 * (собирается при вступлении в школу).
 */
export async function grantAiConsent(slug: string, _prev: TgFormState, fd: FormData): Promise<TgFormState> {
  const { user: me } = await requireSchoolAccess(slug, ["student"]);
  if (fd.get("consentAi") !== "on") return { error: "Отметьте согласие, чтобы продолжить." };
  const u = await db.query.user.findFirst({ where: eq(user.id, me.id), columns: { birthDate: true } });
  if (isMinor(u?.birthDate)) {
    const parent = await db.query.consent.findFirst({
      where: and(eq(consent.userId, me.id), eq(consent.kind, "parent_for_minor"), eq(consent.textVersion, CONSENT_VERSION), isNull(consent.revokedAt)),
    });
    if (!parent) return { error: "До 18 лет согласие даёт родитель — попросите школу отправить ему ссылку." };
  }
  const has = await db.query.consent.findFirst({
    where: and(eq(consent.userId, me.id), eq(consent.kind, "cross_border_ai"), eq(consent.textVersion, CONSENT_VERSION), isNull(consent.revokedAt)),
  });
  if (!has) await db.insert(consent).values({ userId: me.id, kind: "cross_border_ai", textVersion: CONSENT_VERSION, grantedByUserId: me.id });
  refresh(slug);
  return { ok: true, message: "Согласие сохранено. Отправьте ответ в Telegram ещё раз." };
}
