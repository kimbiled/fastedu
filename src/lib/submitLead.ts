export type Lead = {
  name: string;
  phone: string;
  age: string;
  city: string;
  direction: string;
  level: string;
  goal: string;
  timing: string;
  channel: string;
};

/**
 * Заглушка отправки заявки.
 *
 * TODO_REPLACE — подключите реальный приёмник: route handler `/api/lead`,
 * Telegram-бот, CRM или почтовый сервис. Всё остальное — валидация,
 * состояния загрузки и ошибки, экран успеха — уже готово и менять не нужно.
 */
export async function submitLead(lead: Lead): Promise<{ ok: true } | { ok: false; message: string }> {
  await new Promise((r) => setTimeout(r, 700));
  if (process.env.NODE_ENV !== "production") {
    // eslint-disable-next-line no-console
    console.info("[FAST EDUCATION] заявка (заглушка):", lead);
  }
  return { ok: true };
}
