import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Panel } from "@/components/app/ui";
import { EXAM_SCALE, fmtScore, paceWords, WEEK_MS, weeksWord, worksDat, worksWord, type Forecast } from "../forecast";
import type { GoalView } from "../queries";
import { ForecastChart } from "./ForecastChart";
import { GoalEditor } from "./GoalEditor";

const fmtDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Almaty" });
const dateOf = (ymd: string) => new Date(`${ymd}T09:00:00+05:00`);

type Who = { self: true } | { self: false; name: string };

/** Главная строка прогноза + пояснения. Только из реальных работ; иначе — честное состояние. */
export function forecastText(v: GoalView, who: Who): { headline: ReactNode; label: string; lines: ReactNode[] } {
  const g = v.goal!;
  const f = v.forecast as Forecast;
  const s = (n: number) => fmtScore(g.exam, n);
  const you = who.self ? "вы" : who.name.split(" ")[0];
  const results = who.self ? "ваши результаты" : "результаты";
  const weak = v.weakest.length ? (
    <>
      Что тянет вниз: {v.weakest.map((w, i) => (
        <span key={w.label}>
          {i ? "; " : ""}
          {w.of} <b className="font-medium text-chalk">{w.label}</b> — {s(w.value)}
        </span>
      ))}
      .
    </>
  ) : null;
  const dateLine = (bd: { verdict: string; weeksLeft: number; projected: number; neededPerWeek: number } | null, level: number): ReactNode => {
    if (!bd || !g.examDate) return null;
    const when = fmtDate.format(dateOf(g.examDate));
    const left = Math.max(0, Math.floor(bd.weeksLeft));
    if (bd.verdict === "past") return `Дата экзамена (${when}) прошла — обновите цель.`;
    if (bd.verdict === "ok") return `К экзамену ${when} (через ${weeksWord(left)}) при текущем темпе ${you} успеваете — даже по осторожной оценке.`;
    if (bd.verdict === "edge") return `К экзамену ${when} (через ${weeksWord(left)}) — на грани: успеваете, только если темп не упадёт.`;
    const proj = bd.projected > level + 1e-9 ? ` Прогноз к этой дате ≈ ${s(bd.projected)}.` : "";
    return `К экзамену ${when} (через ${weeksWord(left)}) при текущем темпе не успеть.${proj} Чтобы успеть, нужно ${paceWords(g.exam, bd.neededPerWeek)}.`;
  };

  switch (f.kind) {
    case "no_data":
      return {
        headline: "Прогноза пока нет",
        label: "нет оценённых работ",
        lines: [
          "Пройдите пробник или сдайте эссе на проверку — после трёх оценённых работ появится оценка, сколько недель до цели.",
        ],
      };
    case "need_more":
      return {
        headline: `Нужно ещё ${worksWord(f.need)}`,
        label: "для прогноза",
        lines: [
          `Сейчас ${worksWord(f.have)}, последняя — ${s(f.latest!)}.${f.latestAtTarget ? " Это уже уровень цели — закрепите его следующими работами." : ""}`,
        ],
      };
    case "short_span":
      return {
        headline: "Рано считать темп",
        label: `${worksWord(f.have)} за ${f.spanDays} дн.`,
        lines: [`Для честной оценки работы должны быть разнесены хотя бы на 2 недели. Прогноз появится после следующей оценённой работы через ${f.waitDays} дн. или позже.`],
      };
    case "reached":
      return f.confirmed
        ? {
            headline: "Балл уже достигнут",
            label: `последние работы ≈ ${s(f.recent)}`,
            lines: [`Медиана трёх последних работ — ${s(f.recent)} при цели ${s(g.target)}. Можно поднять цель.`],
          }
        : {
            headline: "Почти у цели",
            label: "оценка",
            lines: [`По тренду уровень уже около ${s(g.target)}, но последние работы ниже. Подтвердите следующей работой.`],
          };
    case "flat":
      return {
        headline: f.falling ? "Балл снижается" : "Темп не растёт",
        label: `уровень ≈ ${s(f.level)} · оценка`,
        lines: [
          f.falling
            ? `По ${worksDat(f.have)} балл идёт вниз (${paceWords(g.exam, f.perWeek)}). С таким темпом до ${s(g.target)} не дойти — стоит обсудить подготовку с преподавателем.`
            : `По ${worksDat(f.have)} балл почти не меняется (${paceWords(g.exam, f.perWeek)}). С таким темпом до ${s(g.target)} не дойти — нужно менять подготовку.`,
          weak,
          dateLine(f.byDate, f.level),
        ].filter(Boolean),
      };
    case "eta": {
      const range = f.beyond ? "больше двух лет" : f.weeksHigh == null ? `от ${weeksWord(f.weeksLow)}` : `${f.weeksLow}–${weeksWord(f.weeksHigh)}`;
      return {
        headline: <>≈ {range}</>,
        label: "оценка",
        lines: [
          `При текущем темпе (${paceWords(g.exam, f.perWeek)}) — столько до ${s(g.target)}. Уровень по последним работам ≈ ${s(f.level)}, считали по ${worksDat(f.have)}.${f.weeksHigh == null && !f.beyond ? ` Верхнюю границу назвать нельзя: ${results} сильно скачут.` : ""}`,
          dateLine(f.byDate, f.level),
          weak,
        ].filter(Boolean),
      };
    }
  }
}

/**
 * Цель и прогноз. full — с графиком и формой (страница прогресса, B2C);
 * compact — для дашборда. editSlug — показать форму (только сам ученик).
 */
export function GoalPanel({
  view,
  who,
  variant = "full",
  editSlug,
  moreHref,
  practiceHref,
}: {
  view: GoalView;
  who: Who;
  variant?: "full" | "compact";
  /** Строка slug для формы ("" — B2C). undefined — только просмотр. */
  editSlug?: string;
  moreHref?: string;
  practiceHref?: string;
}) {
  const g = view.goal;
  if (!g) {
    return (
      <Panel title="Цель и прогноз">
        {editSlug != null ? (
          <div className="space-y-4">
            <p className="text-small text-muted">
              Какой экзамен и балл нужен? По оценённым работам посчитаем, сколько недель до цели при текущем темпе.
            </p>
            <GoalEditor slug={editSlug} goal={null} today={todayOf(view.now)} />
          </div>
        ) : (
          <p className="text-small text-muted">{who.self ? "Цель не поставлена." : `${who.name} ещё не поставил(а) цель.`}</p>
        )}
      </Panel>
    );
  }

  const t = forecastText(view, who);
  const scale = EXAM_SCALE[g.exam];
  const f = view.forecast!;
  // Пунктир — только для роста: снижение вперёд не рисуем.
  const trend =
    f.kind === "eta" && view.points.length >= 2
      ? {
          level: f.level,
          from: f.levelAt,
          perWeek: f.perWeek,
          until: view.now + Math.min(26, Math.max(4, f.beyond ? 26 : (f.weeksHigh ?? f.weeksMid))) * WEEK_MS,
        }
      : null;
  const examAt = g.examDate ? dateOf(g.examDate).getTime() : null;
  const aside = (
    <span className="tnum text-small text-muted">
      {scale.label} · цель <b className="font-medium text-chalk">{fmtScore(g.exam, g.target)}</b>
      {g.examDate ? ` · экзамен ${fmtDate.format(dateOf(g.examDate))}` : ""}
    </span>
  );

  return (
    <Panel title="Цель и прогноз" aside={aside}>
      <div className="space-y-4" data-testid="goal-forecast">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
          <p className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{t.headline}</p>
          <Badge>{t.label}</Badge>
        </div>
        <ul className="space-y-1.5 text-small text-muted">
          {(variant === "compact" ? t.lines.slice(0, 2) : t.lines).map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        {view.partialSat && g.exam === "sat" ? (
          <p className="text-micro text-muted">Пробники с одной секцией SAT в прогноз не входят — нужен итог по обеим секциям.</p>
        ) : null}
        {variant === "full" && view.points.length >= 2 ? (
          <ForecastChart
            points={view.points.map((p) => ({ at: p.at, score: p.score, label: p.label }))}
            target={g.target}
            decimals={scale.decimals}
            step={scale.step}
            max={scale.max}
            now={view.now}
            trend={trend}
            examAt={examAt}
          />
        ) : null}
        {variant === "full" ? (
          <p className="text-micro text-muted">
            Учитываются{" "}
            {IELTS(g.exam)
              ? "пробники (общий балл или среднее пройденных разделов) и опубликованные проверки эссе и Speaking"
              : g.exam === "sat"
                ? "полные пробники (итог по обеим секциям)"
                : g.exam === "ent_english"
                  ? "пробники: доля набранных баллов в пересчёте на 50"
                  : "пробники: доля набранных баллов, % — официальная шкала NUET не публикуется"}
            . Баллы оценочные; прогноз — устойчивый тренд по всем работам, а не обещание.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {moreHref ? (
            <Link href={moreHref} className="link-rule text-small">
              График и подробности
            </Link>
          ) : null}
          {practiceHref ? (
            <Link href={practiceHref} className="link-rule text-small">
              Разобрать ошибки
            </Link>
          ) : null}
          {editSlug != null ? <GoalEditor slug={editSlug} goal={{ exam: g.exam, target: g.target, examDate: g.examDate }} today={todayOf(view.now)} /> : null}
        </div>
      </div>
    </Panel>
  );
}

const todayOf = (now: number) => new Date(now + 5 * 3600_000).toISOString().slice(0, 10);
const IELTS = (e: string) => e === "ielts_academic" || e === "ielts_general";
