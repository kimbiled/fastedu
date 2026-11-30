import "server-only";
import { desc, eq } from "drizzle-orm";
import { Badge, EmptyState, Panel } from "@/components/app/ui";
import { db } from "@/lib/db";
import { dailySpeaking } from "@/lib/db/schema";
import { canViewStudent } from "@/lib/access";
import { fileUrl } from "@/lib/storage";
import { requireSchoolAccess } from "@/lib/tenant";
import { promptById } from "@/content/speaking-daily";
import { fmtDay } from "@/features/classroom/time";
import { isDemoFeedback } from "../grade";

const STATUS = { asked: "Без ответа", pending: "Проверяется", failed: "Не удалось оценить", graded: "" } as const;

/**
 * «Speaking каждый день»: история вопросов из Telegram и оценочных разборов.
 * Видят: сам ученик, его родитель, сотрудники школы (canViewStudent). studentId по умолчанию — смотрящий.
 */
export async function DailySpeakingHistory({ slug, studentId, limit = 14 }: { slug: string; studentId?: string; limit?: number }) {
  const ctx = await requireSchoolAccess(slug);
  const sid = studentId ?? ctx.user.id;
  if (!(await canViewStudent(ctx.user.id, sid, ctx.school.id))) return null;
  const own = sid === ctx.user.id;

  const rows = await db.select().from(dailySpeaking).where(eq(dailySpeaking.userId, sid)).orderBy(desc(dailySpeaking.day)).limit(limit);
  const graded = rows.filter((r) => r.status === "graded" && r.feedback);
  const avg = graded.length ? graded.reduce((s, r) => s + r.feedback!.overall, 0) / graded.length : null;

  return (
    <Panel
      title="Speaking каждый день"
      aside={graded.length ? <span className="tnum text-micro text-muted">ответов: {graded.length} · средний {avg!.toFixed(1)} (оценочно)</span> : undefined}
    >
      {rows.length ? (
        <ol className="divide-y divide-rule">
          {rows.map((r) => {
            const p = promptById(r.promptId);
            const fb = r.feedback;
            return (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-[8rem_minmax(0,1fr)_5rem] md:gap-5">
                <div className="text-small">
                  <div className="tnum text-chalk">{fmtDay(new Date(`${r.day}T12:00:00+05:00`))}</div>
                  <div className="u-label mt-1.5 text-muted">Part {p?.part ?? "?"}</div>
                </div>
                <div className="order-3 col-span-2 min-w-0 space-y-2 md:order-2 md:col-span-1">
                  <p className="text-small text-chalk">{p?.question ?? "Вопрос удалён из банка"}</p>
                  {fb ? (
                    <div className="grid gap-3 text-small sm:grid-cols-2">
                      <Items title="Получилось" items={fb.strengths} />
                      <Items title="Что исправить" items={fb.improvements} />
                    </div>
                  ) : STATUS[r.status] ? (
                    <p className="text-micro text-muted">{STATUS[r.status]}</p>
                  ) : null}
                  {isDemoFeedback(fb) ? <Badge>Демо-оценка</Badge> : null}
                  {r.audioKey ? <audio controls preload="none" src={fileUrl(r.audioKey)} className="mt-1 h-9 w-full max-w-sm" /> : null}
                  {r.transcript ? (
                    <details className="border border-rule">
                      <summary className="cursor-pointer px-3 py-2 text-micro text-muted">Расшифровка</summary>
                      <p className="whitespace-pre-wrap border-t border-rule px-3 py-2 text-small">{r.transcript}</p>
                    </details>
                  ) : null}
                </div>
                <div className="order-2 text-right md:order-3">
                  {fb ? (
                    <>
                      <div className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{fb.overall.toFixed(1)}</div>
                      <div className="text-micro text-muted">оценочно</div>
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title="Ответов пока нет">
          {own ? "Подключите Telegram выше — бот будет присылать вопрос каждый день, а разборы появятся здесь." : "Ученик ещё не отвечал на вопросы дня в Telegram."}
        </EmptyState>
      )}
    </Panel>
  );
}

function Items({ title, items }: { title: string; items: string[] }) {
  const list = items.slice(0, 2);
  if (!list.length) return null;
  return (
    <div>
      <h4 className="u-label text-muted">{title}</h4>
      <ul className="mt-1.5 space-y-1.5">
        {list.map((s, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-2 size-1.5 shrink-0 bg-chalk" aria-hidden />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
