import type { Metadata } from "next";
import { Badge, Button, EmptyState, PageHeader, Panel, Stat, Table } from "@/components/app/ui";
import { PLATFORM_FEE_PCT, schoolUrl } from "@/config/platform";
import { ADMINS, requireSchoolAccess } from "@/lib/tenant";
import { paymentsStatus } from "@/lib/payments";
import { fmtDateTime } from "@/features/classroom/time";
import { createOffer, markPaidManually, setOfferActive, updateOffer } from "@/features/commerce/actions";
import { MarkPaidForm } from "@/features/commerce/components/MarkPaidForm";
import { OfferForm } from "@/features/commerce/components/OfferForm";
import { EXAM_FORMAT, fmtKzt, ORDER_STATUS_LABEL, providerLabel } from "@/features/commerce/products";
import { schoolOffers, schoolSales, sellableTests } from "@/features/commerce/queries";

export const metadata: Metadata = { title: "Витрина" };

/**
 * «Витрина» (владелец/админ): пробники на продажу под брендом школы и продажи
 * с разделом выручки. Доля школы и комиссия платформы считаются сервером в момент оплаты.
 */
export default async function ShopManagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const [tests, offers, sales] = await Promise.all([sellableTests(ctx.school.id), schoolOffers(ctx.school.id), schoolSales(ctx.school.id)]);
  const pay = paymentsStatus();
  const shopUrl = schoolUrl(slug, "/shop");

  return (
    <div className="space-y-8">
      <PageHeader
        title="Витрина"
        lede={
          <>
            Пробники под брендом школы: покупатель платит на странице <span className="font-medium [overflow-wrap:anywhere]">{shopUrl.replace(/^https?:\/\//, "")}</span>, становится учеником школы и сразу начинает экзамен.
          </>
        }
        actions={
          <a href="/shop" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center border border-rule-strong bg-ink-2 px-5 text-small font-medium hover:border-chalk">
            Открыть витрину ↗
          </a>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Оплачено заказов" value={sales.totals.count} />
        <Stat label="Выручка" value={fmtKzt(sales.totals.amountKzt)} />
        <Stat label="Доля школы" value={fmtKzt(sales.totals.schoolShareKzt)} hint={`${100 - PLATFORM_FEE_PCT}% от каждой оплаты`} />
        <Stat label="Комиссия платформы" value={fmtKzt(sales.totals.platformFeeKzt)} hint={`${PLATFORM_FEE_PCT}% от каждой оплаты`} />
      </div>

      <Panel title="Предложения" aside={<span className="tnum text-micro text-muted">на витрине: {offers.filter((o) => o.active).length}</span>}>
        {offers.length ? (
          <Table head={["Название", "Тест", "Цена", "Живой Speaking", "Оплат", "Статус", ""]}>
            {offers.map((o) => (
              <tr key={o.id} className="align-top">
                <td>
                  <div>
                  <div className="font-medium [overflow-wrap:anywhere]">{o.title}</div>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-micro text-muted hover:text-chalk">Изменить</summary>
                    <div className="mt-3 min-w-[min(28rem,80vw)]">
                      <OfferForm action={updateOffer.bind(null, slug, o.id)} initial={o} submitLabel="Сохранить" />
                    </div>
                  </details>
                  </div>
                </td>
                <td>
                  <div>
                    <div>{o.testTitle}</div>
                    <div className="text-micro text-muted">{EXAM_FORMAT[o.exam] ?? o.exam}</div>
                  </div>
                </td>
                <td className="tnum whitespace-nowrap">{fmtKzt(o.priceKzt)}</td>
                <td>{o.includesExaminer ? "Да, 15 мин" : "—"}</td>
                <td className="tnum">{o.paid}</td>
                <td className="whitespace-nowrap">{o.active ? <Badge tone="lime">На витрине</Badge> : <Badge>Снято</Badge>}</td>
                <td>
                  <form action={setOfferActive.bind(null, slug, o.id, !o.active)}>
                    <Button type="submit" tone="ghost" className="min-h-9 whitespace-nowrap px-3">
                      {o.active ? "Снять с витрины" : "Вернуть на витрину"}
                    </Button>
                  </form>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="На витрине пока пусто">Добавьте первый пробник ниже — он сразу появится на странице витрины.</EmptyState>
        )}
      </Panel>

      <Panel title="Новое предложение">
        {tests.length ? (
          <OfferForm action={createOffer.bind(null, slug)} tests={tests} submitLabel="Добавить на витрину" />
        ) : (
          <EmptyState title="Нет опубликованных тестов">Продавать можно тесты общего банка платформы и свои тесты школы.</EmptyState>
        )}
      </Panel>

      <Panel title="Продажи" aside={<span className="text-micro text-muted">последние 200 заказов</span>}>
        {sales.rows.length ? (
          <Table head={["Дата", "Покупатель", "Предложение", "Сумма", "Оплата", "Доля школы", "Комиссия", "Статус"]}>
            {sales.rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="tnum whitespace-nowrap">{fmtDateTime(r.paidAt ?? r.createdAt)}</td>
                <td>
                  <div>
                    <div>{r.buyerName ?? r.userName ?? "—"}</div>
                    {r.buyerPhone ? <div className="tnum text-micro text-muted">{r.buyerPhone}</div> : null}
                  </div>
                </td>
                <td className="[overflow-wrap:anywhere]">{r.offerTitle}</td>
                <td className="tnum whitespace-nowrap">{fmtKzt(r.amountKzt)}</td>
                <td>{providerLabel(r.provider, r.installments)}</td>
                <td className="tnum whitespace-nowrap">{r.status === "paid" ? fmtKzt(r.schoolShareKzt) : "—"}</td>
                <td className="tnum whitespace-nowrap">{r.status === "paid" ? fmtKzt(r.platformFeeKzt) : "—"}</td>
                <td>
                  <div>
                  <Badge tone={r.status === "paid" ? "lime" : r.status === "pending" ? "line" : "alert"}>{ORDER_STATUS_LABEL[r.status]}</Badge>
                  {r.status === "pending" || r.status === "failed" ? (
                    <div className="mt-2">
                      <MarkPaidForm action={markPaidManually.bind(null, slug, r.id)} />
                    </div>
                  ) : null}
                  {r.provider === "manual" && r.externalId ? (
                    <div className="mt-1 max-w-[16rem] text-micro text-muted [overflow-wrap:anywhere]">{manualNote(r.externalId)}</div>
                  ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="Продаж пока нет">Здесь появятся заказы с витрины: кто купил, сумма и раздел выручки.</EmptyState>
        )}
      </Panel>

      <Panel title="Способы оплаты">
        <ul className="-my-2 divide-y divide-rule text-small">
          <li className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
            <span>Kaspi.kz</span>
            <span className="text-muted">{pay.kaspi ? "Подключён" : pay.demo ? "Не подключён · демо-оплата" : "Не подключён"}</span>
          </li>
          <li className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
            <span>Рассрочка Kaspi Red 0-0-12</span>
            <span className="text-muted">{pay.kaspiRed ? `Включена для цен от ${fmtKzt(pay.kaspiRedMinKzt)}` : "Выключена"}</span>
          </li>
          <li className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
            <span>Наличные или перевод в школе</span>
            <span className="text-muted">Отметьте заказ оплаченным в таблице продаж</span>
          </li>
        </ul>
        <p className="mt-4 text-micro text-muted">
          Комиссия платформы — {PLATFORM_FEE_PCT}% от суммы заказа, записывается в заказ в момент оплаты. Комиссию Kaspi за приём платежей и рассрочку удерживает Kaspi по договору мерчанта.
        </p>
      </Panel>
    </div>
  );
}

/** "manual:<adminId>:<iso>:<заметка>" → «заметка» */
function manualNote(externalId: string) {
  return /^manual:[^:]+:\d{4}-\d{2}-\d{2}T[\d:.]+Z:(.*)$/.exec(externalId)?.[1] ?? null;
}
