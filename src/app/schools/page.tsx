import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Cta, H2, Row } from "@/components/primitives";
import { PLATFORM_NAME, TRADEMARK_NOTE } from "@/config/platform";
import { schoolPlans, schoolPlansNotes, schoolsPage as copy } from "@/content/platform";
import { PublicFooter, PublicHeader } from "@/features/auth/chrome";

export const metadata: Metadata = {
  title: { absolute: `${copy.metaTitle} — ${PLATFORM_NAME}` },
  description: copy.metaDescription,
};

/**
 * Неделя центра на доске — не данные, а схема того, что делает кабинет.
 * Длительность — высотой, как на лендинге: 90 минут — 108px, 60 — 72px.
 */
const WEEK = [
  { day: "ПН", label: "Урок", sub: "Посещаемость", min: 90, tone: "line" },
  { day: "ВТ", label: "Домашка", sub: "Writing Task 2", min: 60, tone: "line" },
  { day: "СР", label: "Проверка", sub: "AI-черновик → преподаватель", min: 60, tone: "line" },
  { day: "ЧТ", label: "Урок", sub: "План с AI", min: 90, tone: "line" },
  { day: "ПТ", label: "Родителям", sub: "PDF-отчёт", min: 60, tone: "line" },
  { day: "СБ", label: "Пробный экзамен", sub: "Под брендом школы", min: 90, tone: "blue" },
] as const;

function WeekBoard() {
  return (
    <div className="border-t border-l border-rule" aria-label="Неделя учебного центра в кабинете" role="img">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {WEEK.map((c) => (
          <div key={c.day} className="border-r border-b border-rule bg-ink p-0">
            <div className="u-label tnum border-b border-rule px-4 py-2.5 text-muted">{c.day}</div>
            <div className="h-[124px] p-2">
              <div
                className={`relative flex flex-col justify-between px-3 py-3 ${
                  c.min >= 90 ? "h-[108px]" : "h-[72px]"
                } ${c.tone === "blue" ? "bg-blue text-chalk" : "bg-ink-2 text-chalk"}`}
              >
                <span className="u-label">{c.label}</span>
                <span className={`text-micro leading-tight ${c.tone === "blue" ? "text-muted-blue" : "text-muted"}`}>
                  {c.sub}
                </span>
                {c.tone === "line" ? <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-blue" /> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SchoolsPage() {
  return (
    <>
      <PublicHeader brand={PLATFORM_NAME} brandHref="/schools" />
      <main>
        {/* ── Первый экран ── */}
        <section className="border-b border-rule">
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
            <div className="u-label hidden border-r border-rule py-10 pr-4 text-right text-muted md:block">
              <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Для школ</span>
            </div>
            <div className="px-5 py-14 sm:px-8 md:py-20 lg:px-14">
              <h1 className="u-display max-w-[18ch] text-[clamp(2.1rem,7vw,5.25rem)] lg:text-[clamp(2.5rem,6vw,5.25rem)]">
                {copy.hero.title.map((line, i) => (
                  <span key={line} className="block">
                    {line}
                    {i === copy.hero.title.length - 1 ? (
                      <span aria-hidden className="ml-3 inline-block h-[0.62em] w-[0.62em] bg-blue align-baseline" />
                    ) : null}
                  </span>
                ))}
              </h1>
              <p className="u-body mt-8 text-lead text-muted">{copy.hero.lede}</p>
              <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Cta href="/signup/school" tone="primary">
                  {copy.hero.primary}
                  <Arrow />
                </Cta>
                <Cta href="#pricing" tone="outline">
                  {copy.hero.secondary}
                </Cta>
              </div>
              <p className="mt-5 text-small text-muted">{copy.hero.note}</p>
              <div className="mt-14">
                <WeekBoard />
              </div>
            </div>
          </div>
        </section>

        {/* ── Что внутри ── */}
        <Row marker="Что внутри" tone="ink2">
          <H2>Всё, что центр сейчас ведёт в таблицах и чатах</H2>
          <div className="mt-12 grid grid-cols-1 border-t border-rule sm:grid-cols-2">
            {copy.features.map((f, i) => (
              <div
                key={f.title}
                className={`border-b border-rule py-8 ${i % 2 === 0 ? "sm:border-r sm:pr-10" : "sm:pl-10"}`}
              >
                <h3 className="u-display text-h3 leading-tight">{f.title}</h3>
                <p className="u-body mt-3.5 text-small text-muted">{f.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-[80ch] text-micro text-muted">{TRADEMARK_NOTE}</p>
        </Row>

        {/* ── Как проходит пилот ── */}
        <Row marker="Пилот" tone="ink">
          <H2>{copy.stepsTitle}</H2>
          <ol className="mt-12 grid grid-cols-1 border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
            {copy.steps.map((s, i) => (
              <li key={s.title} className="border-b border-rule py-8 sm:px-6 sm:first:pl-0 lg:border-r lg:last:border-r-0">
                <div className="mb-6 flex items-center gap-3">
                  <span className="u-label tnum text-chalk">Шаг {i + 1}</span>
                  <span aria-hidden className="h-px w-6 shrink-0 bg-blue" />
                  <span aria-hidden className="h-px flex-1 bg-rule" />
                </div>
                <h3 className="u-display text-h4 leading-tight">{s.title}</h3>
                <p className="u-body mt-3 text-small text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </Row>

        {/* ── Тарифы ── */}
        <Row id="pricing" marker="Тарифы" tone="ink2">
          <div className="grid grid-cols-1 gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <H2>{copy.pricingTitle}</H2>
            <p className="u-body text-lead text-muted lg:self-end">{copy.pricingLede}</p>
          </div>

          <div className="mt-12 border-t border-rule">
            <div className="u-label hidden grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,15rem)] gap-8 border-b border-rule py-3 text-muted lg:grid">
              <span>Тариф</span>
              <span>Что входит</span>
              <span>Стоимость</span>
            </div>
            {schoolPlans.map((p) => (
              <article
                key={p.id}
                className={`grid grid-cols-1 gap-x-8 gap-y-6 border-b border-rule py-9 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,15rem)] ${
                  p.featured ? "bg-ink" : ""
                }`}
              >
                <div className={p.featured ? "lg:pl-4" : undefined}>
                  <h3 className="u-display text-h3 leading-none">{p.name}</h3>
                  <p className="mt-3 text-small text-muted">{p.lead}</p>
                </div>
                <ul className="space-y-2">
                  {p.rows.map((r) => (
                    <li key={r} className="flex items-baseline gap-3 text-small text-muted">
                      <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] bg-blue" />
                      {r}
                    </li>
                  ))}
                </ul>
                <div className={`flex flex-col items-start gap-5 ${p.featured ? "lg:pr-4" : ""}`}>
                  <p className="u-display tnum text-price leading-none" data-price>
                    {p.price}
                    {p.period ? (
                      <span className="mt-2 block text-small font-normal tracking-normal text-muted">{p.period}</span>
                    ) : null}
                  </p>
                  <Cta href="/signup/school" tone={p.featured ? "primary" : "outline"} className="w-full sm:w-auto lg:w-full">
                    {p.cta}
                    <Arrow />
                  </Cta>
                </div>
              </article>
            ))}
          </div>
          <ul className="mt-6 space-y-1.5">
            {schoolPlansNotes.map((n) => (
              <li key={n} className="flex items-baseline gap-3 text-small text-muted">
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] border border-blue" />
                {n}
              </li>
            ))}
          </ul>
        </Row>

        {/* ── Вопросы ── */}
        <Row marker="Вопросы" tone="ink">
          <H2>{copy.faqTitle}</H2>
          <dl className="mt-12 border-t border-rule">
            {copy.faq.map((f) => (
              <div
                key={f.q}
                className="grid grid-cols-1 gap-x-10 gap-y-3 border-b border-rule py-7 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]"
              >
                <dt className="u-display text-h4 leading-tight">{f.q}</dt>
                <dd className="u-body text-small text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </Row>

        {/* ── Финал ── */}
        <section className="border-t border-rule bg-blue text-chalk">
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
            <div className="u-label hidden border-r border-white/25 py-10 pr-4 text-right text-muted-blue md:block">
              <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Подключение</span>
            </div>
            <div className="px-5 py-20 sm:px-8 md:py-24 lg:px-14">
              <h2 className="u-display max-w-[16ch] text-[clamp(2.2rem,6.5vw,4.75rem)]">{copy.finale.title}</h2>
              <p className="u-body mt-6 text-h4 text-chalk">{copy.finale.body}</p>
              <Link
                href="/signup/school"
                className="u-label mt-10 inline-flex items-center gap-4 bg-chalk px-8 py-5 text-blue transition-colors duration-150 ease-[var(--ease-out)] hover:bg-ink hover:text-chalk"
              >
                {copy.finale.cta}
                <Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}

