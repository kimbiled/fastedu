import Link from "next/link";
import { notFound } from "next/navigation";
import { getSchoolBySlug } from "@/lib/tenant";
import { publicOffers } from "@/features/commerce/queries";
import { EXAM_FORMAT, fmtKzt } from "@/features/commerce/products";

/** Витрина школы: активные пробники. Только факты: формат, что входит, цена. */
export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const school = await getSchoolBySlug(slug);
  if (!school) notFound();
  const offers = await publicOffers(school.id);

  return (
    <>
      <h1 className="u-display text-h2">Пробные экзамены</h1>
      <p className="mt-3 max-w-2xl text-body text-muted">
        Онлайн, в браузере, с таймером как на экзамене. После оплаты пробник сразу открывается в кабинете {school.name}. Баллы — оценочные.
      </p>

      {offers.length ? (
        <ul className="mt-8 border-t border-rule">
          {offers.map((o) => (
            <li key={o.id} className="grid gap-4 border-b border-rule py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-8">
              <div className="min-w-0">
                <p className="u-label text-muted">{EXAM_FORMAT[o.exam] ?? o.exam}</p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-h4 font-bold [overflow-wrap:anywhere]">{o.title}</h2>
                {o.description ? <p className="mt-2 max-w-[60ch] text-small text-muted">{o.description}</p> : null}
                {o.includesExaminer ? (
                  <p className="mt-3 flex items-baseline gap-2 text-small">
                    <span aria-hidden className="size-1.5 shrink-0 -translate-y-0.5 bg-blue" />
                    Плюс 15 минут Speaking по видео с преподавателем школы — время выбираете сами
                  </p>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <span className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{fmtKzt(o.priceKzt)}</span>
                <Link
                  href={`/shop/o/${o.id}`}
                  className="inline-flex min-h-11 items-center justify-center bg-blue px-5 text-small font-medium text-white transition-colors duration-150 hover:bg-blue-deep"
                >
                  Купить
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 border border-dashed border-rule-strong px-5 py-10 text-center">
          <p className="font-[family-name:var(--font-display)] text-h4 font-bold">Пока нечего купить</p>
          <p className="mx-auto mt-2 max-w-md text-small text-muted">Школа ещё не выставила пробники на продажу. Загляните позже или напишите школе.</p>
        </div>
      )}
    </>
  );
}
