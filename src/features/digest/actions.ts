"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolAccess } from "@/lib/tenant";
import { putState } from "@/lib/user-state";
import { sendMessage } from "@/lib/messaging";
import { buildDigest } from "./build";
import { digestMessage } from "./run";
import { DIGEST_CONSENT_VERSION, normalizeWaPhone, readDigestPref, type DigestPref } from "./prefs";

export type DigestFormState = { ok?: boolean; error?: string; message?: string; fieldErrors?: Record<string, string> } | null;

/** Родитель включает/выключает недельный отчёт в WhatsApp. Согласие — явной галочкой. */
export async function saveDigestSettings(slug: string, _prev: DigestFormState, fd: FormData): Promise<DigestFormState> {
  const { user } = await requireSchoolAccess(slug, ["parent"]);
  const enabled = fd.get("enabled") === "on";
  const lang = fd.get("lang") === "kk" ? "kk" : "ru";
  const phoneRaw = String(fd.get("phone") ?? "");
  const phone = normalizeWaPhone(phoneRaw);
  const prev = await readDigestPref(user.id);

  const fieldErrors: Record<string, string> = {};
  if (enabled && !phone) fieldErrors.phone = "Номер WhatsApp в формате +7 701 123 45 67.";
  if (enabled && !prev?.enabled && fd.get("consent") !== "on") fieldErrors.consent = "Без согласия мы не можем отправлять сообщения в WhatsApp.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const now = new Date().toISOString();
  const next: DigestPref = {
    enabled,
    channel: "whatsapp",
    phone: phone ?? prev?.phone ?? "",
    optedInAt: enabled ? (prev?.enabled ? prev.optedInAt : now) : (prev?.optedInAt ?? null),
    optedOutAt: enabled ? null : prev?.enabled ? now : (prev?.optedOutAt ?? null),
    consentVersion: enabled ? (prev?.enabled ? prev.consentVersion || DIGEST_CONSENT_VERSION : DIGEST_CONSENT_VERSION) : (prev?.consentVersion ?? ""),
  };
  try {
    await Promise.all([putState(user.id, "pref:digest", next), putState(user.id, "pref:lang", lang)]);
  } catch (e) {
    console.error("[digest] save", e);
    return { error: "Не удалось сохранить. Попробуйте ещё раз." };
  }
  revalidatePath(`/s/${slug}/settings/messages`);
  return { ok: true, message: enabled ? "Готово: отчёт будет приходить по воскресеньям вечером." : "Отчёт в WhatsApp выключен." };
}

/** Разработка: отправить отчёт этой недели в консоль сервера (без записи в журнал рассылки). */
export async function sendDigestTest(slug: string): Promise<DigestFormState> {
  const { user } = await requireSchoolAccess(slug, ["parent"]);
  if (process.env.NODE_ENV === "production") return { error: "Тестовая отправка доступна только в разработке." };
  const d = await buildDigest(user.id);
  if (!d.children.length) return { error: "К аккаунту не привязаны дети — отправлять нечего." };
  const r = await sendMessage(digestMessage(d, d.pref?.phone || "+70000000000", "console"));
  return r.ok ? { ok: true, message: "Отправлено в консоль сервера (и в .data/outbox.jsonl)." } : { error: "Не отправилось — смотрите консоль сервера." };
}
