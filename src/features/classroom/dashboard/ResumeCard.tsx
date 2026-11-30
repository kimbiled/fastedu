import { Badge, ButtonLink, Panel } from "@/components/app/ui";
import type { SchoolContext } from "@/lib/tenant";
import { fmtDateTime, fmtTime, localParts, requestTime } from "../time";
import { attemptItems, draftItems, nextLessonItems, type ResumeItem } from "./queries";

const KIND: Record<ResumeItem["kind"], string> = { draft: "Черновик", attempt: "Пробный экзамен", lesson: "Ближайший урок" };

function savedLabel(d: Date) {
  const now = localParts(new Date(requestTime()));
  const p = localParts(d);
  return p.y === now.y && p.m === now.m && p.d === now.d ? `сохранено сегодня в ${fmtTime(d)}` : `сохранено ${fmtDateTime(d)}`;
}

/**
 * «Продолжить с места остановки» — первая карточка на каждом дашборде:
 * черновики (только этой школы), незаконченные пробные экзамены с остатком времени,
 * ближайший урок.
 */
export async function ResumeCard({ ctx }: { ctx: SchoolContext }) {
  const [drafts, attempts, lessons] = await Promise.all([draftItems(ctx), attemptItems(ctx), nextLessonItems(ctx)]);
  const items = [...attempts, ...drafts, ...lessons].slice(0, 6);
  const unfinished = attempts.length + drafts.length;
  const now = requestTime();

  return (
    <Panel title="Продолжить с места остановки" aside={unfinished ? <span className="tnum text-micro text-muted">незаконченного: {unfinished}</span> : null}>
      {items.length ? (
        <ul className="-my-2 divide-y divide-rule">
          {items.map((it) => {
            const soon = it.kind === "lesson" && it.at && it.at.getTime() - now < 30 * 60_000;
            return (
              <li key={it.key} className="grid gap-3 py-3 sm:grid-cols-[10.5rem_minmax(0,1fr)_auto] sm:items-center">
                <span className="whitespace-nowrap [&>span]:whitespace-nowrap">
                  <Badge tone={it.kind === "attempt" ? "blue" : "line"}>{KIND[it.kind]}</Badge>
                </span>
                <div className="min-w-0">
                  <div className="truncate text-small font-medium">{it.title}</div>
                  <div className="truncate text-micro text-muted">
                    {it.detail}
                    {it.kind === "draft" && it.at ? <span className="tnum"> · {savedLabel(it.at)}</span> : null}
                    {it.kind === "attempt" && it.minutesLeft ? <span className="tnum"> · осталось {it.minutesLeft} мин</span> : null}
                    {it.kind === "lesson" && it.at ? <span className="tnum"> · {fmtDateTime(it.at)}</span> : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {it.meetingUrl && soon ? (
                    <a
                      href={it.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center bg-blue px-3 text-small font-medium text-chalk hover:bg-blue-deep"
                    >
                      Войти на урок
                    </a>
                  ) : null}
                  {it.action ? (
                    <ButtonLink href={it.href} tone={it.kind === "lesson" ? "secondary" : "primary"} className="min-h-9 px-3">
                      {it.action}
                    </ButtonLink>
                  ) : it.meetingUrl && !soon ? (
                    <a href={it.meetingUrl} target="_blank" rel="noopener noreferrer" className="link-rule text-small">
                      Ссылка на урок
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-small text-muted">
          Незаконченного нет. Всё, что вы начнёте писать в кабинете — эссе, проверку, план урока, — сохранится само, и продолжить можно будет отсюда.
        </p>
      )}
    </Panel>
  );
}
