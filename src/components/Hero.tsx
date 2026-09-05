import { hero, week } from "@/content/site";
import { Arrow } from "./primitives";

/** Одна разметка на все ширины: на десктопе — матрица, на телефоне — стопка. */
const cell = "border-b border-rule lg:border-r";

type Block = (typeof week.blocks)[number];

function blockAt(row: number, col: number): Block | undefined {
  return week.blocks.find((b) => b.row === row && b.col === col);
}

/** Заслонка цвета доски уезжает вправо, открывая уже залитую ячейку. */
function Shutter({ delay }: { delay: number }) {
  return (
    <span
      aria-hidden
      className="cell-wipe absolute inset-0 z-10 bg-ink"
      style={{ ["--d" as string]: `${delay}ms` }}
    />
  );
}

function LessonCell({ day, block, delay }: { day: string; block?: Block; delay: number }) {
  if (!block) {
    return <div className={`${cell} hidden bg-ink lg:block lg:min-h-[108px]`} />;
  }

  const tones = {
    blue: { box: "bg-blue text-chalk", sub: "text-muted-blue" },
    lime: { box: "bg-lime text-ink", sub: "text-ink/70" },
    line: { box: "bg-ink-2 text-chalk", sub: "text-muted" },
  } as const;
  const t = tones[block.tone];
  // Слот — 90 минут. Часовое занятие занимает две трети его высоты:
  // длительность здесь читается размером, а не подписью.
  const height = block.min >= week.slotMinutes ? "lg:h-[108px]" : "lg:h-[72px]";

  return (
    <div className={`${cell} bg-ink lg:min-h-[108px]`}>
      <div
        className={`relative flex items-center justify-between gap-4 overflow-hidden px-5 py-4 sm:px-8 lg:flex-col lg:items-stretch lg:justify-between lg:px-4 lg:py-3 ${height} ${t.box}`}
      >
        {block.tone !== "line" && <Shutter delay={delay} />}
        <span className="relative flex items-baseline gap-3 lg:block">
          <span className="u-label w-8 shrink-0 opacity-70 lg:hidden">{day}</span>
          <span className="u-label">{block.label}</span>
        </span>
        <span className={`relative flex items-baseline gap-3 text-small leading-tight ${t.sub}`}>
          {block.sub}
          <span className="tnum shrink-0 opacity-80">{block.min} мин</span>
        </span>
        {block.tone === "line" && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-blue" />}
      </div>
    </div>
  );
}

/** Шесть мест — это потолок группы, а не заявление о свободных местах. */
function Seats() {
  return (
    <div className={`${cell} flex items-center justify-between gap-6 px-5 py-6 sm:px-8 lg:flex-col lg:items-start lg:justify-end lg:gap-3 lg:px-4 lg:py-6`}>
      <span className="u-label text-muted">Мест в группе</span>
      <div>
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="h-5 w-2.5 bg-lime" />
          ))}
        </div>
        <p className="mt-2 text-small text-muted">
          <span className="tnum text-chalk">6</span> — максимум, всегда
        </p>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="border-t border-rule">
      <div className="mx-auto w-full max-w-[1440px] lg:border-l lg:border-rule">
        <div className="lg:grid lg:grid-cols-[var(--rail)_repeat(6,minmax(0,1fr))]">
          {/* Шапка дней — существует только там, где есть колонки дней */}
          <div className="hidden lg:contents">
            <div className={`${cell} h-12`} />
            {week.days.map((d) => (
              <div key={d} className={`${cell} u-label flex h-12 items-center px-4 text-muted`}>
                {d}
              </div>
            ))}
          </div>

          {/* Заголовок — объявление, наклеенное поверх расписания */}
          <div className={`${cell} hidden lg:block`} />
          <div className={`${cell} px-5 py-11 sm:px-8 lg:col-span-6 lg:px-8 lg:py-9`}>
            <h1 className="u-display text-[clamp(2.1rem,7vw,5.25rem)] lg:text-[clamp(2.5rem,6vw,5.25rem)]">
              {hero.title.map((line, i) => (
                <span key={i} className="block">
                  {line}
                  {i === hero.title.length - 1 && (
                    <span
                      aria-hidden
                      className="ml-4 hidden h-[0.62em] w-[0.62em] translate-y-[0.02em] bg-blue align-baseline lg:inline-block"
                    />
                  )}
                </span>
              ))}
            </h1>
          </div>

          {/* Лид и второстепенное действие */}
          <div className={`${cell} hidden lg:block`} />
          <div className={`${cell} flex flex-col justify-between gap-6 px-5 py-8 sm:px-8 lg:col-span-3 lg:px-8 lg:py-6`}>
            <p className="u-body max-w-[46ch] text-lead text-muted">{hero.lede}</p>
            <a href="#plans" className="u-label link-rule inline-flex w-fit items-center gap-2 text-muted">
              {hero.secondary}
              <Arrow />
            </a>
          </div>

          {/* Главное действие живёт в залитой ячейке, а не парит над сеткой */}
          <a
            href="#lead"
            className={`${cell} group relative flex items-center justify-between gap-4 overflow-hidden bg-blue px-5 py-6 text-chalk transition-colors duration-200 ease-[var(--ease-out)] hover:bg-[#3350ff] sm:px-8 lg:col-span-2 lg:flex-col lg:items-stretch lg:justify-between lg:px-8 lg:py-6`}
          >
            <Shutter delay={0} />
            <span className="relative">
              <span className="u-label block text-muted-blue">Бесплатно</span>
              <span className="u-display mt-2 block text-h3 leading-[1.05] lg:mt-6">
                Пройти <br className="hidden lg:inline" />
                диагностику
              </span>
            </span>
            <Arrow className="relative h-5 w-5 shrink-0 transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-1 lg:mt-4 lg:self-end" />
          </a>

          <Seats />

          {/* Часы и занятия: настоящая учебная неделя */}
          {week.hours.map((h, row) => (
            <div key={h} className="lg:contents">
              <div
                className={`${cell} u-label flex items-center gap-3 px-5 py-3 text-muted sm:px-8 lg:justify-end lg:px-4 lg:py-4 lg:pt-4`}
              >
                <time>{h}</time>
                <span aria-hidden className="h-px flex-1 bg-rule lg:hidden" />
              </div>
              {week.days.map((d, col) => (
                <LessonCell key={d} day={d} block={blockAt(row, col)} delay={140 + (row * 6 + col) * 45} />
              ))}
            </div>
          ))}

          {/* Легенда и факты */}
          <div className={`${cell} hidden lg:block`} />
          <div className={`${cell} px-5 py-6 sm:px-8 lg:col-span-6 lg:px-8 lg:py-4`}>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              {week.legend.map((l) => (
                <span key={l.text} className="flex items-center gap-2.5">
                  <span
                    aria-hidden
                    className={`h-3 w-3 shrink-0 ${
                      l.tone === "blue" ? "bg-blue" : l.tone === "lime" ? "bg-lime" : "border border-blue bg-ink-2"
                    }`}
                  />
                  <span className="text-small text-muted">{l.text}</span>
                </span>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-3">
              {hero.facts.map((f) => (
                <span key={f} className="text-small text-muted">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="border-b border-rule px-5 py-5 text-small text-muted sm:px-8 lg:px-14">{hero.note}</p>
      </div>
    </section>
  );
}
