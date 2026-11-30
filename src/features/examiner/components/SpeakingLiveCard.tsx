import { ButtonLink, Panel } from "@/components/app/ui";
import type { SchoolContext } from "@/lib/tenant";
import { fmtDateTime, requestTime } from "@/features/classroom/time";
import { speakingEntitlements } from "../entitlement";
import { studentSlots } from "../queries";

/**
 * «Живой Speaking» для дашборда ученика: ближайшая запись, свежая оценка
 * или сколько сессий можно записать. Ничего не рисует, если у ученика нет ни права, ни записей.
 */
export async function SpeakingLiveCard({ ctx }: { ctx: SchoolContext }) {
  if (ctx.role !== "student") return null;
  const [ent, mine] = await Promise.all([speakingEntitlements(ctx.school.id, ctx.user.id), studentSlots(ctx.school.id, ctx.user.id)]);
  if (!ent.total && !mine.length) return null;
  const now = requestTime();
  const next = mine
    .filter((s) => s.status === "booked" && s.startsAt.getTime() + s.durationMin * 60_000 > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];
  const graded = mine.find((s) => s.status === "done" && s.result);
  const free = ent.free.length;

  return (
    <Panel title="Живой Speaking">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0 text-small">
          {next ? (
            <>
              <div className="tnum font-medium">{fmtDateTime(next.startsAt)} · 15 минут</div>
              <div className="text-micro text-muted">Экзаменатор: {next.examinerName}</div>
            </>
          ) : free ? (
            <div className="font-medium">Можно записаться: {free} {free === 1 ? "сессия" : free < 5 ? "сессии" : "сессий"}</div>
          ) : graded?.result ? (
            <div>
              Последняя оценка: <span className="tnum font-medium">{graded.result.overall.toFixed(1)}</span>
            </div>
          ) : (
            <div className="text-muted">Все сессии записаны.</div>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {next?.meetingUrl && next.startsAt.getTime() - now < 30 * 60_000 ? (
            <a href={next.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center bg-blue px-3 text-small font-medium text-white hover:bg-blue-deep">
              Войти на встречу
            </a>
          ) : null}
          <ButtonLink href="/speaking-live" tone={free && !next ? "primary" : "secondary"} className="min-h-9 px-3">
            {free && !next ? "Выбрать время" : "Открыть"}
          </ButtonLink>
        </div>
      </div>
    </Panel>
  );
}
