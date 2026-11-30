import {
  about,
  audience,
  brand,
  contacts,
  diagnostic,
  doors,
  doorsStrip,
  finale,
  flow,
  included,
  legal,
  support,
  nav,
  plans,
  plansOutro,
  teachers,
  tempo,
  why,
} from "@/content/site";
import { TRADEMARK_NOTE } from "@/config/platform";
import { Arrow, Cta, H2, RegMarks, Row, RuledList } from "./primitives";

/* ── 2. Коротко о школе ──────────────────────────────────────────── */

export function About() {
  return (
    <Row id="about" marker="О школе" tone="ink2">
      <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div>
          <H2>{about.title}</H2>
          <div className="mt-9 max-w-[62ch]">
            {about.body.map((p) => (
              <p key={p} className="u-body mb-5 text-lead text-muted last:mb-0">
                {p}
              </p>
            ))}
          </div>
        </div>
        <div>
          <RuledList
            items={about.marks.map((m) => (
              <span key={m} className="flex items-baseline gap-3">
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] bg-blue" />
                {m}
              </span>
            ))}
          />
        </div>
      </div>
    </Row>
  );
}

/* ── 4. Почему FAST EDUCATION ────────────────────────────────────── */

export function Why() {
  return (
    <section className="on-paper border-t border-rule bg-paper text-ink">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-rule-paper py-10 pr-4 text-right text-muted-paper md:block">
          <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Почему мы</span>
        </div>
        <div className="px-5 py-14 sm:px-8 md:py-20 lg:px-14">
          <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
            <div>
              <H2>{why.lead.title}</H2>
              <p className="u-body mt-7 text-lead text-muted-paper">{why.lead.body}</p>
              <p className="u-body mt-5 text-lead text-muted-paper">
                В группе до 6 человек ученик получает:
              </p>
            </div>

            {/* Шесть мест — шесть строк. Место и то, что оно даёт. */}
            <div className="relative border border-ink">
              <RegMarks />
              {why.lead.gains.map((g, i) => (
                <div
                  key={g}
                  className={`flex items-center gap-5 px-5 py-4 ${
                    i < why.lead.gains.length - 1 ? "border-b border-rule-paper" : ""
                  }`}
                >
                  <span className="u-label tnum w-6 shrink-0 text-muted-paper">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span aria-hidden className="h-5 w-2.5 shrink-0 bg-blue" />
                  <span className="text-small leading-snug">{g}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 border-t border-rule-paper sm:grid-cols-2">
            {why.rest.map((item, i) => (
              <div
                key={item.title}
                className={`border-b border-rule-paper py-8 sm:py-9 ${
                  i % 2 === 0 ? "sm:border-r sm:pr-10" : "sm:pl-10"
                }`}
              >
                <h3 className="u-display text-h3 leading-tight">{item.title}</h3>
                <p className="u-body mt-3.5 text-body text-muted-paper">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 5. Бесплатная диагностика ───────────────────────────────────── */

export function Diagnostic() {
  return (
    <Row id="diagnostic" marker="Диагностика" tone="ink">
      <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div>
          <H2>{diagnostic.title}</H2>
          <p className="u-body mt-7 text-lead text-muted">{diagnostic.lede}</p>
        </div>
        <RuledList items={diagnostic.finds.map((x) => <span key={x}>{x}</span>)} />
      </div>

      <h3 className="u-display mt-20 text-h3">{diagnostic.stepsTitle}</h3>
      <ol className="mt-8 grid grid-cols-1 border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
        {diagnostic.steps.map((s, i) => (
          <li
            key={s.title}
            className="relative border-b border-rule py-8 sm:px-6 sm:first:pl-0 lg:border-r lg:last:border-r-0"
          >
            <div className="mb-6 flex items-center gap-3">
              {/* Синий по грунту даёт 3:1 — для метки в 11px этого мало, поэтому мелом. */}
              <span className="u-label tnum text-chalk">Шаг {i + 1}</span>
              <span aria-hidden className="h-px w-6 shrink-0 bg-blue" />
              <span aria-hidden className="h-px flex-1 bg-rule" />
            </div>
            <h4 className="u-display text-h4 leading-tight">{s.title}</h4>
            <p className="u-body mt-3 text-small text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <Cta href="#lead" tone="primary">
          {diagnostic.cta}
          <Arrow />
        </Cta>
        <p className="text-small text-muted">{diagnostic.note}</p>
      </div>
    </Row>
  );
}

/* ── 6. Программы и стоимость ────────────────────────────────────── */

export function Plans() {
  return (
    <Row id="plans" marker="Программы" tone="ink2">
      <H2>Программы и стоимость</H2>

      <div className="mt-12 border-t border-rule">
        {/* Шапка таблицы — только на десктопе, где колонки существуют */}
        <div className="u-label hidden grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,11rem)_minmax(0,15rem)] gap-8 border-b border-rule py-3 text-muted lg:grid">
          <span>Программа</span>
          <span>Что входит</span>
          <span>Нагрузка</span>
          <span>Стоимость</span>
        </div>

        {plans.map((p) => (
          <article
            key={p.id}
            className={`relative grid grid-cols-1 gap-x-8 gap-y-6 border-b border-rule py-9 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,11rem)_minmax(0,15rem)] ${
              p.featured ? "bg-ink" : ""
            }`}
          >
            <div>
              <h3 className="u-display text-h3 leading-none">{p.name}</h3>
              {p.tier && (
                <p className="mt-3 inline-block border border-rule-strong px-2.5 py-1 text-micro text-muted">
                  {p.tier}
                </p>
              )}
            </div>

            <ul className="space-y-2">
              {p.rows.map((r) => (
                <li key={r} className="flex items-baseline gap-3 text-small text-muted">
                  <span
                    aria-hidden
                    className={`h-1.5 w-1.5 shrink-0 translate-y-[-2px] ${
                      r.includes("иностранн") ? "bg-lime" : "bg-blue"
                    }`}
                  />
                  {r}
                </li>
              ))}
              {p.fit && <li className="pt-2 text-small leading-relaxed text-muted">{p.fit}</li>}
            </ul>

            <div className="text-small text-muted">
              <p className="tnum text-chalk">{p.lessons}</p>
              <p className="tnum mt-1.5">{p.duration}</p>
            </div>

            <div className="flex flex-col items-start gap-5">
              <p className="u-display tnum text-price leading-none" data-price>
                {p.price}
                {p.period && <span className="ml-2 align-baseline text-small font-normal text-muted">{p.period}</span>}
              </p>
              <Cta href="#lead" tone={p.featured ? "primary" : "outline"} className="w-full sm:w-auto lg:w-full">
                {p.tier ? `Выбрать ${p.tier}` : "Записаться"}
                <Arrow />
              </Cta>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-6 border border-rule-strong p-7 md:flex-row md:items-center">
        <div>
          <h3 className="u-display text-h3">{plansOutro.title}</h3>
          <p className="u-body mt-3 text-small text-muted">{plansOutro.body}</p>
        </div>
        <Cta href="#lead" tone="lime" className="shrink-0">
          {plansOutro.cta}
          <Arrow />
        </Cta>
      </div>
    </Row>
  );
}

/* ── 7. Standard или Intensive ───────────────────────────────────── */

export function Tempo() {
  return (
    <Row marker="Темп" tone="ink">
      <H2>{tempo.title}</H2>
      <div className="mt-12 grid grid-cols-1 border-t border-rule md:grid-cols-2">
        {tempo.columns.map((c, i) => (
          <div key={c.name} className={`border-b border-rule py-9 ${i === 0 ? "md:border-r md:pr-12" : "md:pl-12"}`}>
            <div className="flex items-baseline gap-4">
              <h3 className="u-display text-h2 leading-none">{c.name}</h3>
              <span aria-hidden className={`h-2.5 w-2.5 ${i === 0 ? "bg-blue" : "bg-lime"}`} />
            </div>
            <p className="mt-6 text-small text-muted">{c.lead}</p>
            <RuledList className="mt-4" items={c.items.map((x) => <span key={x}>{x}</span>)} />
          </div>
        ))}
      </div>
      <p className="mt-8 text-small text-muted">{tempo.note}</p>
    </Row>
  );
}

/* ── 8. Как проходит обучение ────────────────────────────────────── */

export function Flow() {
  return (
    <Row marker="Обучение" tone="ink2">
      <H2>{flow.title}</H2>
      <ol className="mt-12 border-t border-rule">
        {flow.steps.map((s, i) => (
          <li
            key={s.title}
            className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-6 gap-y-2 border-b border-rule py-7 md:grid-cols-[4rem_minmax(0,18rem)_minmax(0,1fr)] md:items-center"
          >
            <span className="u-label tnum text-muted">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="u-display text-h4 leading-tight">{s.title}</h3>
            <p className="col-start-2 text-small text-muted md:col-start-3">{s.body}</p>
          </li>
        ))}
      </ol>
    </Row>
  );
}

/* ── 9. Что получает ученик ──────────────────────────────────────── */

export function Included() {
  return (
    <Row marker="В курсе" tone="ink">
      <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <H2>{included.title}</H2>
        <ul className="grid grid-cols-1 border-t border-rule sm:grid-cols-2">
          {included.items.map((x, i) => (
            <li
              key={x}
              className={`flex items-baseline gap-3 border-b border-rule py-3.5 text-small ${
                i % 2 === 0 ? "sm:border-r sm:pr-6" : "sm:pl-6"
              }`}
            >
              <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] bg-blue" />
              {x}
            </li>
          ))}
        </ul>
      </div>
    </Row>
  );
}

/* ── 10. Преподаватели ───────────────────────────────────────────── */

export function Teachers() {
  return (
    <Row id="teachers" marker="Преподаватели" tone="ink2">
      <div className="grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <H2>{teachers.title}</H2>
        <p className="u-body text-lead text-muted lg:self-end">{teachers.lede}</p>
      </div>

      <div className="mt-12 border-t border-rule">
        {teachers.list.map((t) => (
          <article
            key={t.id}
            className="grid grid-cols-1 gap-x-10 gap-y-5 border-b border-rule py-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]"
          >
            <div>
              <h3 className="u-display text-h4 leading-tight text-muted">{t.name}</h3>
              <p className="u-label mt-3 flex items-center gap-2.5 text-muted">
                {t.foreign && <span aria-hidden className="h-2.5 w-2.5 bg-lime" />}
                {t.role}
              </p>
            </div>

            <div>
              <dl className="border-t border-rule">
                {t.rows.map((r) => (
                  <div
                    key={r.label}
                    className="flex flex-wrap items-baseline gap-x-4 border-b border-rule py-2 text-small"
                  >
                    <dt className="w-full text-muted sm:w-[13rem] sm:shrink-0">{r.label}</dt>
                    <dd className="text-muted">{r.value}</dd>
                  </div>
                ))}
              </dl>
              {t.quote && (
                <p className="u-body mt-5 border-t border-rule pt-4 text-small italic text-muted">
                  «{t.quote}»
                </p>
              )}
            </div>
          </article>
        ))}
      </div>

      <p className="mt-6 flex items-start gap-3 text-micro text-muted">
        <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-lime" />
        {teachers.placeholderNote}
      </p>

      <Cta href="#lead" tone="outline" className="mt-8">
        {teachers.cta}
        <Arrow />
      </Cta>
    </Row>
  );
}

/* ── 11. Для кого ────────────────────────────────────────────────── */

export function Audience() {
  return (
    <Row marker="Кому подойдёт" tone="ink">
      <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div>
          <H2>{audience.title}</H2>
          <p className="u-body mt-6 text-lead text-muted">{audience.lede}</p>
        </div>
        <ul className="border-t border-rule">
          {audience.items.map((x) => (
            <li key={x} className="flex items-baseline gap-4 border-b border-rule py-4 text-body">
              <span aria-hidden className="h-2 w-2 shrink-0 translate-y-[-1px] border border-blue" />
              {x}
            </li>
          ))}
        </ul>
      </div>
    </Row>
  );
}

/* ── 12½. Две новые двери: пробные экзамены и кабинет для школ ───── */

export function Doors() {
  return (
    <Row marker="Ещё" tone="ink2">
      <h2 className="sr-only">{doorsStrip.title}</h2>
      <div className="grid grid-cols-1 border-t border-l border-rule md:grid-cols-2">
        {doorsStrip.items.map((d) => (
          <a
            key={d.href}
            href={d.href}
            className="group flex flex-col justify-between gap-8 border-r border-b border-rule bg-ink p-6 transition-colors duration-150 hover:bg-[#161a26] sm:p-8"
          >
            <div>
              <h3 className="u-display text-h3 leading-tight">{d.title}</h3>
              <p className="u-body mt-3 text-small text-muted">{d.body}</p>
            </div>
            <span className="u-label inline-flex items-center gap-3 text-chalk">
              {d.cta}
              <Arrow className="transition-transform duration-150 group-hover:translate-x-1" />
            </span>
          </a>
        ))}
      </div>
      <p className="mt-5 max-w-[80ch] text-micro text-muted">{TRADEMARK_NOTE}</p>
    </Row>
  );
}

/* ── 13. Финальный призыв ────────────────────────────────────────── */

export function Finale() {
  return (
    <section className="border-t border-rule bg-blue text-chalk">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-white/25 py-10 pr-4 text-right text-muted-blue md:block">
          <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Первый шаг</span>
        </div>
        <div className="px-5 py-20 sm:px-8 md:py-28 lg:px-14">
          <h2 className="u-display max-w-[16ch] text-[clamp(2.2rem,6.5vw,4.75rem)]">{finale.title}</h2>
          <div className="mt-8 max-w-[54ch]">
            {finale.body.map((p, i) => (
              <p key={p} className={`u-body mb-3 ${i === 0 ? "text-h4 text-chalk" : "text-body text-muted-blue"}`}>
                {p}
              </p>
            ))}
          </div>
          <a
            href="#lead"
            className="u-label mt-11 inline-flex items-center gap-4 bg-chalk px-8 py-5 text-blue transition-colors duration-150 ease-[var(--ease-out)] hover:bg-lime hover:text-ink"
          >
            {finale.cta}
            <Arrow />
          </a>
          <div className="mt-14 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/25 pt-6">
            {finale.strip.map((s) => (
              <span key={s} className="u-label text-muted-blue">
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 15. Подвал ──────────────────────────────────────────────────── */

export function Footer() {
  const items = Object.values(contacts);
  return (
    <footer className="border-t border-rule bg-ink">
      <div className="mx-auto w-full max-w-[1440px] px-5 py-16 sm:px-8 lg:px-14">
        <div className="grid grid-cols-1 gap-x-12 gap-y-12 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_minmax(0,16rem)]">
          <div>
            <p className="u-label flex items-center gap-3">
              <span aria-hidden className="block h-3 w-3 bg-blue" />
              {brand.name}
            </p>
            <p className="u-body mt-5 max-w-[38ch] text-small text-muted">{brand.tagline}</p>
            <p className="u-label mt-8 text-muted">{brand.strip}</p>
          </div>

          <nav aria-label="Навигация в подвале">
            <ul className="border-t border-rule">
              {nav.map((n) => (
                <li key={n.id} className="border-b border-rule">
                  <a href={`#${n.id}`} className="block py-2.5 text-small text-muted">
                    <span className="link-rule">{n.label}</span>
                  </a>
                </li>
              ))}
              {doors.map((d) => (
                <li key={d.href} className="border-b border-rule">
                  <a href={d.href} className="block py-2.5 text-small text-muted">
                    <span className="link-rule">{d.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <ul className="border-t border-rule">
              {items.map((c) => (
                <li key={c.label} className="border-b border-rule py-2.5">
                  <a
                    href={c.href}
                    className="block text-small"
                    {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    <span className="u-label block text-muted">{c.label}</span>
                    <span className="link-rule tnum mt-1.5 inline-block text-chalk">{c.value}</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <p className="u-label text-muted">{support.title}</p>
              <p className="mt-1.5 text-micro text-muted">{support.note}</p>
              <p className="mt-2.5 flex flex-col gap-1.5 text-small">
                <a href={support.phone.href} className="link-rule tnum self-start text-chalk">
                  {support.phone.value}
                </a>
                <a href={support.email.href} className="link-rule self-start break-all text-chalk">
                  {support.email.value}
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-x-10 gap-y-4 border-t border-rule pt-7 text-micro text-muted md:flex-row md:items-center md:justify-between">
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 [&::-webkit-details-marker]:hidden">
              <span>{legal.entity}</span>
              <span className="tnum">{legal.bin}</span>
              <span>{legal.country}</span>
              <span className="link-rule text-chalk">
                <span className="group-open:hidden">Реквизиты</span>
                <span className="hidden group-open:inline">Скрыть реквизиты</span>
              </span>
            </summary>
            <dl className="mt-4 grid max-w-[44rem] grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
              {legal.requisites.map((r) => (
                <div key={r.label} className="contents">
                  <dt>{r.label}</dt>
                  <dd className="tnum break-words text-chalk">{r.value}</dd>
                </div>
              ))}
            </dl>
          </details>
          <p className="flex flex-wrap gap-x-6 gap-y-1">
            {legal.links.map((l) => (
              <a key={l.label} href={l.href} className="link-rule">
                {l.label}
              </a>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
