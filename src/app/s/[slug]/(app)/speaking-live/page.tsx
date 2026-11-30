import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, PageHeader, Panel, Table } from "@/components/app/ui";
import { requireSchoolAccess, type SchoolContext } from "@/lib/tenant";
import { ActionButton, ConfirmForm } from "@/features/classroom/components/forms";
import { fmtDateTime, fmtDay, fmtTime, localParts, requestTime } from "@/features/classroom/time";
import { bookSlot, cancelBooking, cancelSlot, createSlot, grantSpeaking } from "@/features/examiner/actions";
import { GrantForm } from "@/features/examiner/components/GrantForm";
import { SlotForm } from "@/features/examiner/components/SlotForm";
import { speakingEntitlements } from "@/features/examiner/entitlement";
import { openSlots, recentEntitlements, schoolStaff, schoolStudents, staffSlots, studentSlots } from "@/features/examiner/queries";
import { canCancelUntil, CANCEL_HOURS, SLOT_STATUS_LABEL } from "@/features/examiner/rules";
import { PRODUCT } from "@/features/commerce/products";

export const metadata: Metadata = { title: "Живой Speaking" };

/** Живой Speaking: сотрудники открывают слоты и ставят оценки, ученики записываются. */
export default async function SpeakingLivePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ["owner", "admin", "teacher", "student"]);
  return ctx.role === "student" ? <StudentView ctx={ctx} slug={slug} /> : <StaffView ctx={ctx} slug={slug} />;
}

const LEDE = "15 минут по видео с преподавателем школы, оценка по четырём критериям Speaking. Время — по Астане (UTC+5).";

async function StaffView({ ctx, slug }: { ctx: SchoolContext; slug: string }) {
  const admin = ctx.role === "owner" || ctx.role === "admin";
  const now = new Date(requestTime());
  const [slots, staff, students, grants] = await Promise.all([
    staffSlots(ctx, now),
    admin ? schoolStaff(ctx.school.id) : Promise.resolve(undefined),
    admin ? schoolStudents(ctx.school.id) : Promise.resolve([]),
    admin ? recentEntitlements(ctx.school.id) : Promise.resolve([]),
  ]);
  const lastUrl = slots.findLast((s) => s.examinerId === ctx.user.id)?.meetingUrl ?? undefined;
  const toGrade = slots.filter((s) => s.status === "booked" && s.startsAt <= now).length;

  return (
    <div className="space-y-8">
      <PageHeader title="Живой Speaking" lede={LEDE} />

      <Panel title="Открыть слот">
        <SlotForm action={createSlot.bind(null, slug)} staff={staff} meId={ctx.user.id} defaultUrl={lastUrl} />
      </Panel>

      <Panel title={admin ? "Слоты школы" : "Мои слоты"} aside={toGrade ? <Badge tone="blue">ждут оценки: {toGrade}</Badge> : null}>
        {slots.length ? (
          <Table head={admin ? ["Время", "Экзаменатор", "Ученик", "Статус", ""] : ["Время", "Ученик", "Статус", ""]}>
            {slots.map((s) => {
              const started = s.startsAt <= now;
              return (
                <tr key={s.id}>
                  <td className="tnum whitespace-nowrap">{fmtDateTime(s.startsAt)}</td>
                  {admin ? <td>{s.examinerName}</td> : null}
                  <td>{s.studentName ?? "—"}</td>
                  <td>
                    <Badge tone={s.status === "booked" ? "blue" : s.status === "done" ? "lime" : s.status === "open" ? "line" : "alert"}>
                      {s.status === "done" && s.result ? `Оценка ${s.result.overall.toFixed(1)}` : SLOT_STATUS_LABEL[s.status]}
                    </Badge>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      {s.status === "booked" && started ? (
                        <ButtonLink href={`/speaking-live/${s.id}`} className="min-h-9 px-3">
                          Оценить
                        </ButtonLink>
                      ) : null}
                      {s.status === "done" ? (
                        <ButtonLink href={`/speaking-live/${s.id}`} tone="ghost" className="min-h-9 px-3">
                          Открыть
                        </ButtonLink>
                      ) : null}
                      {s.status === "booked" && !started && s.meetingUrl ? (
                        <a href={s.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center px-3 text-small underline">
                          Ссылка
                        </a>
                      ) : null}
                      {(s.status === "open" || s.status === "booked") && !started && (admin || s.examinerId === ctx.user.id) ? (
                        <ConfirmForm
                          action={cancelSlot.bind(null, slug, s.id)}
                          confirm={s.status === "booked" ? "Отменить слот? Ученик потеряет запись, право на Speaking вернётся ему." : "Отменить свободный слот?"}
                        >
                          Отменить
                        </ConfirmForm>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <EmptyState title="Слотов пока нет">Откройте первый слот выше — ученики с правом на живой Speaking увидят его и запишутся.</EmptyState>
        )}
      </Panel>

      {admin ? (
        <Panel title="Право на живой Speaking">
          <p className="mb-4 text-small text-muted">
            Право дают покупка пробника «с живым Speaking» на витрине или школа — например, ученикам курса. Одно право — одна сессия; при отмене записи право возвращается.
          </p>
          {students.length ? <GrantForm action={grantSpeaking.bind(null, slug)} students={students} /> : <p className="text-small text-muted">В школе пока нет учеников.</p>}
          {grants.length ? (
            <div className="mt-6">
              <Table head={["Когда", "Ученик", "Откуда"]}>
                {grants.map((g) => (
                  <tr key={g.id}>
                    <td className="tnum whitespace-nowrap">{g.paidAt ? fmtDateTime(g.paidAt) : "—"}</td>
                    <td>{g.studentName}</td>
                    <td>{g.product === PRODUCT.speakingGrant ? "Выдано школой" : "Покупка на витрине"}</td>
                  </tr>
                ))}
              </Table>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}

async function StudentView({ ctx, slug }: { ctx: SchoolContext; slug: string }) {
  const now = new Date(requestTime());
  const [ent, mine, open] = await Promise.all([speakingEntitlements(ctx.school.id, ctx.user.id), studentSlots(ctx.school.id, ctx.user.id), openSlots(ctx.school.id, now)]);
  const free = ent.free.length;
  const upcoming = mine.filter((s) => s.status === "booked" && s.startsAt.getTime() + s.durationMin * 60_000 > now.getTime());
  const past = mine.filter((s) => !upcoming.includes(s));

  // Свободные слоты по дням (часы школы)
  const days = new Map<string, typeof open>();
  for (const s of open) {
    const p = localParts(s.startsAt);
    const k = `${p.y}-${p.m}-${p.d}`;
    days.set(k, [...(days.get(k) ?? []), s]);
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Живой Speaking" lede={LEDE} />

      {upcoming.length ? (
        <Panel title="Мои записи">
          <ul className="-my-2 divide-y divide-rule">
            {upcoming.map((s) => {
              const cancellable = canCancelUntil(s.startsAt).getTime() > now.getTime();
              return (
                <li key={s.id} className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div>
                    <div className="tnum text-small font-medium">{fmtDateTime(s.startsAt)} · 15 минут</div>
                    <div className="text-micro text-muted">
                      Экзаменатор: {s.examinerName}
                      {cancellable ? ` · отменить можно до ${fmtDateTime(canCancelUntil(s.startsAt))}` : ` · отмена закрыта (меньше ${CANCEL_HOURS} ч до начала)`}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-start gap-3">
                    {s.meetingUrl ? (
                      <a href={s.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-white hover:bg-blue-deep">
                        Войти на встречу
                      </a>
                    ) : null}
                    {cancellable ? (
                      <ActionButton action={cancelBooking.bind(null, slug, s.id)} tone="ghost" pendingLabel="Отменяем…">
                        Отменить запись
                      </ActionButton>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : null}

      <Panel title="Свободное время" aside={<span className="tnum text-micro text-muted">доступно записей: {free}</span>}>
        {!free ? (
          <EmptyState
            title={ent.total ? "Все сессии уже записаны" : "Нет права на живой Speaking"}
            action={
              <ButtonLink href="/shop" tone="secondary">
                Пробники с живым Speaking
              </ButtonLink>
            }
          >
            {ent.total
              ? "Каждое право — одна 15-минутная сессия. Новая — с покупкой пробника с живым Speaking или от школы."
              : "Его дают пробник с живым Speaking на витрине школы или сама школа — спросите у администратора."}
          </EmptyState>
        ) : open.length ? (
          <div className="grid gap-6">
            {[...days.values()].map((list) => (
              <section key={list[0].id}>
                <h3 className="u-label mb-2 text-muted">{fmtDay(list[0].startsAt)}</h3>
                <ul className="flex flex-wrap gap-3">
                  {list.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 border border-rule-strong bg-ink-2 py-1.5 pr-1.5 pl-3">
                      <span className="tnum text-small font-medium">{fmtTime(s.startsAt)}</span>
                      <span className="text-micro text-muted">{s.examinerName}</span>
                      <ActionButton action={bookSlot.bind(null, slug, s.id)} tone="primary" pendingLabel="…">
                        Записаться
                      </ActionButton>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <EmptyState title="Свободных слотов пока нет">Школа ещё не открыла время. Загляните позже — ваше право на сессию сохранится.</EmptyState>
        )}
      </Panel>

      {past.length ? (
        <Panel title="Прошедшие сессии">
          <Table head={["Когда", "Экзаменатор", "Результат", ""]}>
            {past.map((s) => (
              <tr key={s.id}>
                <td className="tnum whitespace-nowrap">{fmtDateTime(s.startsAt)}</td>
                <td>{s.examinerName}</td>
                <td>
                  {s.status === "done" && s.result ? (
                    <span className="tnum font-medium">{s.result.overall.toFixed(1)}</span>
                  ) : (
                    <span className="text-muted">{s.status === "booked" ? "Ждёт оценки" : SLOT_STATUS_LABEL[s.status]}</span>
                  )}
                </td>
                <td>
                  {s.status === "done" ? (
                    <Link href={`/speaking-live/${s.id}`} className="text-small underline">
                      Разбор
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : null}
    </div>
  );
}
