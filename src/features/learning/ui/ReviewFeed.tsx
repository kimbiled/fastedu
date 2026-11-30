import Link from "next/link";
import { ButtonLink, EmptyState, Panel, Stat, Table } from "@/components/app/ui";
import { LAST_BOX } from "../leitner";
import { reviewFeed } from "../queries";
import { ReviewCard } from "./ReviewCard";

const fmtDay = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Almaty" });

export function mistakesWord(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ошибка`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ошибки`;
  return `${n} ошибок`;
}

/**
 * «Мои ошибки»: что повторить сейчас, ошибки по навыкам, что дальше по графику.
 * base — адрес страницы (/practice в кабинете, /mock/practice в B2C), testsHref — каталог пробников.
 */
export async function ReviewFeed({
  slug,
  userId,
  schoolId,
  skill,
  base,
  testsHref,
}: {
  slug: string;
  userId: string;
  schoolId: string | null;
  skill?: string;
  base: string;
  testsHref: string;
}) {
  const feed = await reviewFeed(userId, schoolId, { skill, limit: 10 });
  const active = feed.dueTotal + feed.upcomingTotal;
  const activeGroup = skill ? feed.groups.find((g) => g.key === skill) : null;
  const nextAt = feed.upcoming[0]?.dueAt;

  if (!feed.groups.length) {
    return (
      <EmptyState title="Ошибок для повторения пока нет" action={<ButtonLink href={testsHref}>Пройти раздел</ButtonLink>}>
        Когда вы сдадите Listening, Reading или SAT, каждый неверный или пропущенный вопрос появится здесь — с объяснением и видеоразбором школы.
        Повторять будем через 1, 3, 7, 14 и 30 дней, пока не запомнится.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Повторить сейчас" value={feed.dueTotal} hint={feed.dueTotal ? "срок повторения наступил" : nextAt ? `следующие — ${fmtDay.format(nextAt)}` : "всё повторено"} />
        <Stat label="В работе" value={active} hint="вернутся по графику" />
        <Stat label="Освоено" value={feed.mastered} hint={`верно ${LAST_BOX} раз подряд по графику`} />
      </div>

      <Panel title="Ошибки по навыкам" aside={skill ? <Link href={base} className="text-small text-muted hover:text-chalk">Все навыки</Link> : null}>
        <p className="mb-4 text-small text-muted">Где чаще всего ошибки? Нажмите на навык, чтобы повторить только его.</p>
        <ul className="divide-y divide-rule border border-rule">
          {feed.groups.map((g) => {
            const left = g.total - g.mastered;
            return (
              <li key={g.key} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <Link
                    href={`${base}?skill=${encodeURIComponent(g.key)}`}
                    aria-current={skill === g.key ? "true" : undefined}
                    className="link-rule text-small font-medium aria-[current=true]:text-blue"
                  >
                    {g.label}: {mistakesWord(g.total)}
                  </Link>
                  <div className="mt-1.5 flex h-1.5 max-w-xs bg-rule" aria-hidden>
                    <span className="bg-blue" style={{ width: `${(g.mastered / g.total) * 100}%` }} />
                  </div>
                </div>
                <span className="tnum text-micro text-muted">
                  {g.due ? `сейчас ${g.due} · ` : ""}
                  {left ? `в работе ${left}` : "всё освоено"}
                  {g.mastered && left ? ` · освоено ${g.mastered}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-micro text-muted">Полоса — доля освоенных.</p>
      </Panel>

      <Panel
        title={activeGroup ? `Повторить: ${activeGroup.label}` : "Повторить сейчас"}
        aside={feed.dueTotal > feed.due.length ? <span className="tnum text-micro text-muted">показано {feed.due.length} из {feed.dueTotal}</span> : null}
      >
        {feed.due.length ? (
          <>
            <p className="mb-6 text-small text-muted">
              Ответьте заново — разбор и видео откроются после ответа. Верно — вопрос вернётся позже, неверно — завтра.
            </p>
            <ol className="divide-y divide-rule">
              {feed.due.map((c) => (
                <ReviewCard key={c.id} slug={slug} card={c} />
              ))}
            </ol>
            <div className="mt-6 border-t border-rule pt-4">
              <ButtonLink href={skill ? `${base}?skill=${encodeURIComponent(skill)}` : base} tone="secondary">
                Обновить список
              </ButtonLink>
            </div>
          </>
        ) : (
          <p className="text-small text-muted">
            {skill ? "По этому навыку на сегодня всё повторено." : "На сегодня всё повторено."}
            {nextAt ? ` Следующее повторение — ${fmtDay.format(nextAt)}.` : ""}
          </p>
        )}
      </Panel>

      {feed.upcoming.length ? (
        <Panel title="Дальше по графику">
          <Table head={["Когда", "Навык", "Вопрос", "Повтор"]}>
            {feed.upcoming.map((u) => (
              <tr key={u.id}>
                <td className="tnum whitespace-nowrap">{fmtDay.format(u.dueAt)}</td>
                <td>{u.skillLabel}</td>
                <td className="tnum">
                  {u.testTitle} · №{u.number}
                </td>
                <td className="tnum">
                  {u.box} из {LAST_BOX}
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : null}
    </div>
  );
}
