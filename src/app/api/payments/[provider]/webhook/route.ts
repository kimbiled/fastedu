import { handleWebhook } from "@/lib/payments/server";

/**
 * Уведомления об оплате от провайдера: POST /api/payments/<kaspi|kaspi_red|invoice>/webhook.
 * Тело читается как текст — подпись считается по сырому телу.
 * Идемпотентно: повтор того же уведомления вернёт 200 с already: true.
 */
export async function POST(request: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const raw = await request.text();
  if (raw.length > 16_000) return Response.json({ error: "too_large" }, { status: 413 });
  const r = await handleWebhook(provider, raw, request.headers);
  return Response.json(r.body, { status: r.status });
}
