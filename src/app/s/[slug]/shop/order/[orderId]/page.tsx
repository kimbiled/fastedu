import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Notice } from "@/components/app/ui";
import { getSchoolBySlug } from "@/lib/tenant";
import { getSession } from "@/lib/session";
import { payDemo } from "@/features/commerce/actions";
import { PayDemoButton } from "@/features/commerce/components/PayDemoButton";
import { RefreshWhilePending } from "@/features/commerce/components/RefreshWhilePending";
import { fmtKzt, ORDER_STATUS_LABEL, providerLabel } from "@/features/commerce/products";
import { shopOrder } from "@/features/commerce/queries";
import { getAdapter } from "@/lib/payments";
import { paymentsDemo } from "@/lib/payments/config";

/**
 * Страница заказа: ждёт оплаты → инструкция провайдера (или демо-кнопка);
 * оплачен → «Начать экзамен». Видит только покупатель (сессия на этом поддомене).
 */
export default async function OrderPage({ params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const { slug, orderId } = await params;
  const school = await getSchoolBySlug(slug);
  if (!school) notFound();
  const [o, session] = await Promise.all([shopOrder(school.id, orderId), getSession()]);
  if (!o) notFound();
  if (!session || session.user.id !== o.userId) {
    return (
      <div className="max-w-xl">
        <h1 className="u-display text-h2">Заказ</h1>
        <p className="mt-4 text-body text-muted">Войдите тем же номером телефона, которым оформляли заказ, чтобы увидеть его.</p>
        <Link href={`/login?next=${encodeURIComponent(`/shop/order/${o.id}`)}`} className="mt-6 inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-white hover:bg-blue-deep">
          Войти
        </Link>
      </div>
    );
  }

  const adapter = o.provider ? getAdapter(o.provider) : null;
  const pending =
    o.status === "pending" && adapter
      ? adapter.describe({ id: o.id, amountKzt: o.amountKzt, buyerPhone: o.buyerPhone, installments: o.installments, title: o.offerTitle })
      : null;

  return (
    <div className="max-w-2xl">
      <p className="u-label text-muted">Заказ № {o.id.slice(0, 8)}</p>
      <h1 className="u-display mt-2 text-h2 [overflow-wrap:anywhere]">{o.offerTitle}</h1>
      <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] border-t border-rule text-small [&>*]:border-b [&>*]:border-rule [&>*]:py-3">
        <dt className="pr-6 text-muted">Сумма</dt>
        <dd className="tnum font-medium">{fmtKzt(o.amountKzt)}</dd>
        <dt className="pr-6 text-muted">Оплата</dt>
        <dd>{providerLabel(o.provider, o.installments)}</dd>
        <dt className="pr-6 text-muted">Статус</dt>
        <dd>
          <Badge tone={o.status === "paid" ? "lime" : o.status === "pending" ? "line" : "alert"}>{ORDER_STATUS_LABEL[o.status]}</Badge>
        </dd>
      </dl>

      {o.status === "paid" ? (
        <div className="mt-8 grid gap-4">
          <Notice tone="success">Оплата получена. Пробник уже в вашем кабинете — можно начинать сейчас или позже.</Notice>
          <div className="flex flex-wrap gap-3">
            <Link href={`/tests/${o.testId}`} className="inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-white hover:bg-blue-deep">
              Начать экзамен
            </Link>
            {o.includesExaminer ? (
              <Link href="/speaking-live" className="inline-flex min-h-11 items-center border border-rule-strong bg-ink-2 px-5 text-small font-medium hover:border-chalk">
                Записаться на живой Speaking
              </Link>
            ) : null}
          </div>
        </div>
      ) : pending ? (
        <div className="mt-8 grid gap-4">
          <p className="text-body">{pending.text}</p>
          {pending.demo && paymentsDemo() ? (
            <PayDemoButton action={payDemo.bind(null, slug, o.id)} />
          ) : (
            <>
              <RefreshWhilePending />
              <p className="text-micro text-muted">Страница обновится сама, когда оплата поступит.</p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-8">
          <Notice tone="error">Оплата не прошла. Оформите заказ заново или напишите школе.</Notice>
          <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center text-small underline">
            К витрине
          </Link>
        </div>
      )}
    </div>
  );
}
