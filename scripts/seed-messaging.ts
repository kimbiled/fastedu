/**
 * ДЕМО-ДАННЫЕ для сообщений (только разработка и показ).
 *
 *   parent@fast.test  — включил недельный отчёт в WhatsApp на демо-номер +77000000001
 *   student@fast.test — Telegram «привязан» к демо-чату 999000001, вопрос дня включён
 *
 * Оценки, посещаемость и домашку не создаёт — отчёт строится из того, что уже есть в базе
 * (scripts/seed-activity.ts). Историю «Speaking каждый день» создаёт сам бот, когда вы
 * отправляете ему голосовое (см. curl-примеры в .env.example).
 *
 * Идемпотентен: перезаписывает только эти настройки.
 * Запуск (после npm run db:seed):
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/seed-messaging.ts
 */
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";

const DEMO_PHONE = "+77000000001";
export const DEMO_CHAT = "999000001";

async function userId(email: string) {
  const u = await db.query.user.findFirst({ where: eq(s.user.email, email), columns: { id: true } });
  if (!u) throw new Error(`Нет пользователя ${email} — сначала npm run db:seed`);
  return u.id;
}

async function put(uid: string, key: string, value: unknown) {
  const now = new Date();
  await db
    .insert(s.userState)
    .values({ userId: uid, key, value, updatedAt: now })
    .onConflictDoUpdate({ target: [s.userState.userId, s.userState.key], set: { value, updatedAt: now } });
}

async function main() {
  const parent = await userId("parent@fast.test");
  const student = await userId("student@fast.test");

  await put(parent, "pref:digest", {
    enabled: true,
    channel: "whatsapp",
    phone: DEMO_PHONE,
    optedInAt: new Date().toISOString(),
    optedOutAt: null,
    consentVersion: "2026-11-digest-1",
  });

  // Демо-чат освобождаем у других аккаунтов (chat_id уникален).
  await db.update(s.telegramLink).set({ chatId: null }).where(eq(s.telegramLink.chatId, DEMO_CHAT));
  await db
    .insert(s.telegramLink)
    .values({ userId: student, chatId: DEMO_CHAT, dailySpeaking: true, linkedAt: new Date() })
    .onConflictDoUpdate({ target: s.telegramLink.userId, set: { chatId: DEMO_CHAT, dailySpeaking: true, linkedAt: new Date() } });

  console.log(`Готово: отчёт родителя → ${DEMO_PHONE}; Telegram ученика → чат ${DEMO_CHAT}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
