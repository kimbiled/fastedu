import "server-only";

/**
 * Отправка кода входа. Провайдер (SMS или WhatsApp) ещё не выбран —
 * в разработке код печатается в консоль сервера.
 */
export async function sendOtp(phone: string, code: string) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n[OTP] ${phone}: ${code}\n`);
    return;
  }
  // TODO: подключить SMS/WhatsApp-провайдера (например, Mobizon или WhatsApp Business API).
  throw new Error("SMS-провайдер не подключён");
}
