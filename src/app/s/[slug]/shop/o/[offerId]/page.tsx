import Link from "next/link";
import { notFound } from "next/navigation";
import { getSchoolBySlug } from "@/lib/tenant";
import { getSession } from "@/lib/session";
import { consentGaps } from "@/features/auth/server";
import { checkout } from "@/features/commerce/actions";
import { CheckoutForm } from "@/features/commerce/components/CheckoutForm";
import { EXAM_FORMAT, fmtKzt } from "@/features/commerce/products";
import { publicOffer } from "@/features/commerce/queries";
import { checkoutMethods } from "@/lib/payments";

/** Покупка одного пробника: что входит, цена, форма оформления. */
export default async function OfferPage({ params }: { params: Promise<{ slug: string; offerId: string }> }) {
  const { slug, offerId } = await params;
  const school = await getSchoolBySlug(slug);
  if (!school) notFound();
  const offer = await publicOffer(school.id, offerId);
  if (!offer) notFound();
  const session = await getSession();
  const signedIn = session
    ? {
        name: session.user.name,
        phone: (session.user as { phoneNumber?: string | null }).phoneNumber ?? null,
        gaps: await consentGaps(session.user.id, "student"),
      }
    : undefined;
  const methods = checkoutMethods(offer.priceKzt).map((m) => ({ id: m.id, label: m.label, terms: m.terms ? [...m.terms] : undefined }));

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
      <div>
        <Link href="/shop" className="inline-flex min-h-9 items-center gap-1.5 text-small text-muted transition-colors hover:text-chalk">
          <span aria-hidden>←</span> Все пробники
        </Link>
        <p className="u-label mt-4 text-muted">{EXAM_FORMAT[offer.exam] ?? offer.exam}</p>
        <h1 className="u-display mt-2 text-h2 [overflow-wrap:anywhere]">{offer.title}</h1>
        <p className="tnum mt-4 font-[family-name:var(--font-display)] text-h3 font-bold">{fmtKzt(offer.priceKzt)}</p>
        {offer.description ? <p className="mt-4 text-small text-muted">{offer.description}</p> : null}
        <ul className="mt-6 border-t border-rule text-small">
          <li className="border-b border-rule py-3">Пробник в браузере, с таймером по разделам</li>
          <li className="border-b border-rule py-3">Открывается сразу после оплаты, в кабинете {school.name}</li>
          {offer.includesExaminer ? (
            <li className="border-b border-rule py-3">15 минут Speaking по видео с преподавателем школы — запись на свободное время в кабинете</li>
          ) : null}
          <li className="border-b border-rule py-3">Баллы оценочные, не официальный результат экзамена</li>
        </ul>
      </div>
      <div className="min-w-0">
        <h2 className="u-label mb-5 text-muted">Оформление</h2>
        <CheckoutForm slug={slug} action={checkout.bind(null, slug, offer.id)} methods={methods} priceKzt={offer.priceKzt} signedIn={signedIn} />
      </div>
    </div>
  );
}
