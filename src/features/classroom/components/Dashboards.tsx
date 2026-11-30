import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Badge, ButtonLink, EmptyState, Panel, Stat, Table } from "@/components/app/ui";
import { listState } from "@/lib/user-state";
import type { SchoolContext } from "@/lib/tenant";
import { visibleGroupIds } from "../access";
import { KIND_LABEL, PROGRAM_LABEL, countWords, pct } from "../labels";
import { attendanceStats, childrenOf, listGroups, publishedFeedback, schoolStats, studentSummary } from "../queries";
import { addDays, currentMonth, fmtDateTime, fmtDay, fmtTime, localParts, requestTime, startOfLocalDay, startOfLocalWeek } from "../time";
import { MeterList, TableView, WeeklyColumns } from "../dashboard/charts";
import { LaunchChecklist } from "../dashboard/LaunchChecklist";
import { ResumeCard } from "../dashboard/ResumeCard";
import { ScoreTrend } from "../dashboard/ScoreTrend";
import { goalView } from "@/features/learning/queries";
import { forecastText, GoalPanel } from "@/features/learning/ui/GoalPanel";
import { ReviewDueCard } from "@/features/learning/ui/ReviewDueCard";
import { BenchmarksPanel } from "@/features/learning/ui/BenchmarksPanel";
import { EXAM_SCALE, fmtScore } from "@/features/learning/forecast";
import { SpeakingLiveCard } from "@/features/examiner/components/SpeakingLiveCard";
import { DailySpeakingHistory } from "@/features/telegram/components/DailySpeakingHistory";
import {
  attendanceByGroup,
  attendanceByWeek,
  commonWeaknesses,
  CRITERION_RU,
  CRITERION_SHORT,
  groupCriteria,
  homeworkMonth,
  homeworkOnTime,
  latestMockScores,
  reviewBacklog,
  reviewTurnaround,
  staffWeekLessons,
  startOfLocalMonth,
  studentsAtRisk,
  unmarkedLessons,
  WRITING_CRITERIA,
  writingScoreHistory,
  type WritingCriterion,
} from "../dashboard/queries";

/* ── Общие кусочки ───────────────────────────────────────────────── */

/** Вопрос, на который отвечает виджет, — первой строкой панели. */
function Question({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-small text-muted">{children}</p>;
}

const weekLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });

function fmtHours(h: number | null) {
  if (h == null) return "—";
  if (h < 1) return "меньше часа";
  if (h < 48) return `${Math.round(h)} ч`;
  return `${Math.round((h / 24) * 10) / 10} дн`.replace(".", ",");
}

function waited(since: Date) {
  const h = (requestTime() - since.getTime()) / 3600_000;
  if (h < 1) return "меньше часа";
  if (h < 24) return `${Math.floor(h)} ч`;
  const d = Math.floor(h / 24);
  return `${d} ${d % 10 === 1 && d % 100 !== 11 ? "день" : d % 10 >= 2 && d % 10 <= 4 && (d % 100 < 10 || d % 100 >= 20) ? "дня" : "дней"}`;
}

const DAY8W = () => addDays(startOfLocalWeek(), -7 * 7);

/* ── Владелец / администратор ───────────────────────────────────── */

export async function AdminDashboard({ ctx }: { ctx: SchoolContext }) {
  const sid = ctx.school.id;
  const since8w = DAY8W();
  const [stats, groups, weeks, onTime, turnaround, backlog, risk, unmarked, attByGroup] = await Promise.all([
    schoolStats(ctx),
    listGroups(ctx),
    attendanceByWeek(sid, "all", 8),
    homeworkOnTime(sid, "all", since8w),
    reviewTurnaround(sid, "all"),
    reviewBacklog(ctx),
    studentsAtRisk(sid, "all"),
    unmarkedLessons(sid, "all"),
    attendanceByGroup(sid, since8w),
  ]);
  const attPct = pct(stats.attendance.came, stats.attendance.total);
  const hw = onTime.reduce((a, r) => ({ expected: a.expected + r.expected, onTime: a.onTime + r.onTime, submitted: a.submitted + r.submitted }), {
    expected: 0,
    onTime: 0,
    submitted: 0,
  });
  const hwPct = pct(hw.onTime, hw.expected);
  const onTimeBy = new Map(onTime.map((r) => [r.groupId, r]));
  const hasMarks = weeks.some((w) => w.total > 0);
  // Новая школа без групп и учеников: графики были бы пустыми — показываем только запуск.
  const fresh = groups.length === 0 && stats.students === 0;

  return (
    <div className="space-y-8">
      <ResumeCard ctx={ctx} />
      <LaunchChecklist schoolId={sid} />
      {fresh ? (
        <p className="text-small text-muted">
          Посещаемость по неделям, домашка в срок, скорость проверки и ученики в зоне риска появятся здесь, когда в школе будут группы, уроки и ученики.
        </p>
      ) : (
        <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="Посещаемость, 30 дней"
            value={attPct == null ? "—" : `${attPct}%`}
            hint={stats.attendance.total ? `${stats.attendance.came} из ${stats.attendance.total} отметок` : "Отметок пока нет"}
          />
          <Stat
            label="Домашка в срок, 8 недель"
            value={hwPct == null ? "—" : `${hwPct}%`}
            hint={hw.expected ? `${hw.onTime} из ${hw.expected} сдач · всего сдано ${hw.submitted}` : "Заданий со сроком пока нет"}
          />
          <Stat
            label="От сдачи до отзыва"
            value={fmtHours(turnaround.medianHours)}
            hint={
              turnaround.n
                ? `медиана за 30 дней, работ: ${turnaround.n}${turnaround.prevMedianHours != null ? ` · до этого ${fmtHours(turnaround.prevMedianHours)}` : ""}`
                : "Опубликованных проверок за 30 дней нет"
            }
          />
          <Stat
            label="Ждут проверки"
            value={backlog.total}
            hint={
              backlog.total ? (
                <>
                  {backlog.over48 ? `дольше 48 ч: ${backlog.over48} · ` : ""}
                  <Link href="/review" className="link-rule">
                    Очередь
                  </Link>
                </>
              ) : (
                "Очередь пуста"
              )
            }
          />
        </div>

        <Panel title="Посещаемость по неделям">
          <Question>Ходят ли ученики на уроки? Доля отметок «был» и «опоздал» за каждую из последних 8 недель.</Question>
          {hasMarks ? (
            <WeeklyColumns
              caption="Посещаемость по неделям"
              data={weeks.map((w) => ({
                label: weekLabel.format(new Date(w.week)),
                value: pct(w.came, w.total),
                detail: w.total ? `${w.came} из ${w.total} отметок` : "отметок нет",
              }))}
            />
          ) : (
            <EmptyState title="Отметок пока нет">Преподаватели отмечают посещаемость на странице урока. Через неделю здесь появится первый столбик.</EmptyState>
          )}
        </Panel>

        <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
          <Panel title={`Ученики в зоне риска${risk.length ? ` · ${risk.length}` : ""}`}>
            <Question>Кого школа может потерять? Два пропуска подряд, две недели без сдач или падающие баллы.</Question>
            {risk.length ? (
              <ul className="divide-y divide-rule border border-rule">
                {risk.slice(0, 8).map((r) => (
                  <li key={r.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-start">
                    <div className="min-w-0">
                      <p className="text-small font-medium">{r.name}</p>
                      <ul className="mt-1 space-y-0.5 text-micro text-muted">
                        {r.reasons.map((x) => (
                          <li key={x}>— {x}</li>
                        ))}
                      </ul>
                    </div>
                    {r.groupId ? (
                      <Link href={`/groups/${r.groupId}`} className="link-rule text-small">
                        {r.groupName}
                      </Link>
                    ) : (
                      <span className="text-micro text-muted">без группы</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-muted">Сейчас никто не подходит под эти признаки.</p>
            )}
          </Panel>

          <Panel title="Проверка и учёт">
            <Question>Не тормозит ли проверка и все ли ведут посещаемость?</Question>
            <div className="space-y-5">
              <div>
                <h3 className="text-small font-medium" data-tour="stat-review">Очередь проверки, самые старые</h3>
                {backlog.items.length ? (
                  <ul className="mt-2 divide-y divide-rule border border-rule">
                    {backlog.items.slice(0, 4).map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-small">
                        <Link href={i.href} className="link-rule min-w-0 truncate">
                          {i.student} · {i.title}
                        </Link>
                        <span className="tnum flex items-center gap-2 text-micro text-muted">
                          ждёт {waited(i.since)}
                          {requestTime() - i.since.getTime() > 48 * 3600_000 ? <Badge tone="alert">48 ч+</Badge> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-small text-muted">Всё проверено.</p>
                )}
              </div>
              <div>
                <h3 className="text-small font-medium">Уроки без отметки, 14 дней</h3>
                {unmarked.total ? (
                  <ul className="mt-2 divide-y divide-rule border border-rule">
                    {unmarked.byTeacher.map((t) => (
                      <li key={t.teacher} className="flex items-center justify-between gap-2 px-4 py-2.5 text-small">
                        <span>{t.teacher}</span>
                        <Link href={t.href} className="link-rule tnum text-micro">
                          уроков: {t.n}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-small text-muted">Все прошедшие уроки отмечены.</p>
                )}
              </div>
            </div>
          </Panel>
        </div>

        <BenchmarksPanel schoolId={sid} shares={ctx.school.shareBenchmarks} />
        </>
      )}

      <Panel title="Группы" aside={<Link href="/groups" className="text-small text-muted hover:text-chalk">Все группы</Link>}>
        {groups.length ? (
          <>
            <Question>Где есть места и какая группа отстаёт? Посещаемость и домашка — за 8 недель.</Question>
            <Table head={["Группа", "Преподаватель", "Мест", "Посещаемость", "ДЗ в срок", "Следующий урок"]}>
              {groups.map((g) => {
                const a = attByGroup.get(g.group.id);
                const o = onTimeBy.get(g.group.id);
                const ap = a ? pct(a.came, a.total) : null;
                const op = o ? pct(o.onTime, o.expected) : null;
                const free = g.group.maxStudents - g.students;
                return (
                  <tr key={g.group.id}>
                    <td>
                      <Link href={`/groups/${g.group.id}`} className="link-rule">
                        {g.group.name}
                      </Link>
                      <span className="ml-2 text-micro text-muted">{PROGRAM_LABEL[g.group.program]}</span>
                    </td>
                    <td>{g.teacherName ?? <span className="text-muted">Не назначен</span>}</td>
                    <td className="tnum whitespace-nowrap">
                      {g.students}/{g.group.maxStudents}
                      {free > 0 ? <span className="ml-1 text-micro text-muted">· свободно {free}</span> : null}
                    </td>
                    <td className="tnum">{ap == null ? <span className="text-muted">—</span> : `${ap}%`}</td>
                    <td className="tnum">{op == null ? <span className="text-muted">—</span> : `${op}%`}</td>
                    <td className="tnum">{g.nextLesson ? fmtDateTime(g.nextLesson) : <span className="text-muted">Нет в расписании</span>}</td>
                  </tr>
                );
              })}
            </Table>
          </>
        ) : (
          <EmptyState title="Групп пока нет" action={<ButtonLink href="/groups">Создать группу</ButtonLink>}>
            Группа — это расписание, ученики и задания. С неё начинается работа школы.
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}

/* ── Преподаватель ───────────────────────────────────────────────── */

export async function TeacherDashboard({ ctx }: { ctx: SchoolContext }) {
  const scope = await visibleGroupIds(ctx);
  const [lessons, backlog, criteria, weak] = await Promise.all([staffWeekLessons(ctx), reviewBacklog(ctx), groupCriteria(ctx), commonWeaknesses(ctx)]);
  const today = startOfLocalDay().getTime();
  const tomorrow = today + 864e5;
  const todays = lessons.filter((l) => l.lesson.startsAt.getTime() >= today && l.lesson.startsAt.getTime() < tomorrow);
  const rest = lessons.filter((l) => !todays.includes(l));
  const noGroups = scope !== "all" && scope.length === 0;

  return (
    <div className="space-y-8">
      <ResumeCard ctx={ctx} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Уроков сегодня" value={todays.length} />
        <Stat label="Уроков на неделе" value={lessons.length} />
        <Stat
          label="Ждут проверки"
          value={backlog.total}
          hint={backlog.total ? `${backlog.over48 ? `дольше 48 ч: ${backlog.over48} · ` : ""}самая старая ждёт ${waited(backlog.oldest!)}` : "Очередь пуста"}
        />
      </div>

      {noGroups ? (
        <EmptyState title="Вас ещё не назначили на группу">Администратор школы назначает преподавателя в настройках группы. После этого здесь появятся уроки и работы.</EmptyState>
      ) : (
        <>
          <Panel title="Сегодня">
            <Question>Какие уроки сегодня и всё ли отмечено? Отметить можно с начала урока.</Question>
            {todays.length ? <LessonList rows={todays} /> : <p className="text-small text-muted" data-tour="today-lesson">Сегодня уроков нет.</p>}
          </Panel>
          <Panel title="Эта неделя">
            {rest.length ? <LessonList rows={rest} withDay /> : <p className="text-small text-muted">Других уроков на этой неделе нет.</p>}
          </Panel>

          <Panel title={`Очередь проверки${backlog.total ? ` · ${backlog.total}` : ""}`} aside={<Link href="/review" className="text-small text-muted hover:text-chalk">Вся очередь</Link>}>
            <Question>Что проверить первым? Сначала самые старые работы.</Question>
            {backlog.items.length ? (
              <ul className="divide-y divide-rule border border-rule">
                {backlog.items.slice(0, 6).map((i) => {
                  const late = requestTime() - i.since.getTime() > 48 * 3600_000;
                  return (
                    <li key={i.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                      <div className="min-w-0">
                        <div className="truncate text-small">{i.student}</div>
                        <div className="truncate text-micro text-muted">
                          {i.title}
                          {i.state === "draft" ? " · черновик AI готов" : i.state === "pending" ? " · AI пишет черновик" : i.state === "failed" ? " · AI не справился" : " · без черновика"}
                        </div>
                      </div>
                      <span className="tnum flex items-center gap-2 text-micro text-muted">
                        ждёт {waited(i.since)}
                        {late ? <Badge tone="alert">48 ч+</Badge> : null}
                      </span>
                      <ButtonLink href={i.href} tone="secondary" className="min-h-9 px-3">
                        Проверить
                      </ButtonLink>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-small text-muted">Все работы проверены.</p>
            )}
          </Panel>

          <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
            <Panel title="Средние по критериям Writing">
              <Question>Что разобрать на следующем уроке? Средний балл группы по каждому критерию из опубликованных проверок за 90 дней.</Question>
              {criteria.length ? (
                <div className="space-y-6">
                  {criteria.map((g) => {
                    const vals = WRITING_CRITERIA.map((k) => g.avg[k]).filter((v): v is number => v != null);
                    const min = vals.length ? Math.min(...vals) : null;
                    return (
                      <div key={g.groupId}>
                        <h3 className="mb-3 flex items-baseline justify-between gap-2 text-small font-medium">
                          <Link href={`/groups/${g.groupId}`} className="link-rule">
                            {g.groupName}
                          </Link>
                          <span className="tnum text-micro font-normal text-muted">работ: {g.works}</span>
                        </h3>
                        <MeterList
                          emphasisLabel="слабее всего"
                          rows={WRITING_CRITERIA.map((k) => ({
                            key: k,
                            label: (
                              <>
                                <span className="tnum">{CRITERION_SHORT[k]}</span> <span className="text-muted">{CRITERION_RU[k]}</span>
                              </>
                            ),
                            value: g.avg[k] ?? null,
                            max: 9,
                            display: g.avg[k] != null ? g.avg[k]!.toFixed(1) : "—",
                            emphasis: min != null && vals.length > 1 && g.avg[k] === min,
                          }))}
                        />
                      </div>
                    );
                  })}
                  <TableView
                    head={["Группа", ...WRITING_CRITERIA.map((k) => CRITERION_SHORT[k])]}
                    rows={criteria.map((g) => [g.groupName, ...WRITING_CRITERIA.map((k) => (g.avg[k] != null ? g.avg[k]!.toFixed(1) : "—"))])}
                  />
                </div>
              ) : (
                <p className="text-small text-muted">Пока нет опубликованных проверок Writing в ваших группах.</p>
              )}
            </Panel>

            <Panel title="Частые слабые места">
              <Question>На что чаще всего указывают проверки за 90 дней?</Question>
              {weak.byCriterion.length || weak.repeated.length ? (
                <div className="space-y-5">
                  {weak.byCriterion.length ? (
                    <div>
                      <h3 className="mb-3 text-small font-medium">Комментарии к тексту по критериям</h3>
                      <MeterList
                        rows={weak.byCriterion.slice(0, 6).map((c, i) => ({
                          key: c.crit,
                          label: (
                            <>
                              <span className="tnum">{CRITERION_SHORT[c.crit as WritingCriterion] ?? c.crit}</span>{" "}
                              <span className="text-muted">{CRITERION_RU[c.crit as WritingCriterion] ?? ""}</span>
                            </>
                          ),
                          value: c.n,
                          max: weak.byCriterion[0].n,
                          emphasis: i === 0,
                        }))}
                      />
                    </div>
                  ) : null}
                  {weak.repeated.length ? (
                    <div>
                      <h3 className="mb-2 text-small font-medium">Повторяется в «Что улучшить»</h3>
                      <ul className="divide-y divide-rule border border-rule">
                        {weak.repeated.map((r) => (
                          <li key={r.text} className="flex items-start justify-between gap-3 px-4 py-2.5 text-small">
                            <span>{r.text}</span>
                            <span className="tnum shrink-0 text-micro text-muted">× {r.n}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-small text-muted">
                  Появится, когда в опубликованных проверках будут комментарии с критерием. Критерий комментария выбирается в редакторе проверки.
                </p>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function LessonList({ rows, withDay }: { rows: Awaited<ReturnType<typeof staffWeekLessons>>; withDay?: boolean }) {
  const now = requestTime();
  return (
    <ul className="divide-y divide-rule border border-rule">
      {rows.map(({ lesson, groupName, marked, students, meetingUrl }) => {
        const started = lesson.startsAt.getTime() <= now;
        const ended = lesson.startsAt.getTime() + lesson.durationMin * 60_000 < now;
        const soon = !ended && lesson.startsAt.getTime() - now < 30 * 60_000;
        const href = `/groups/${lesson.groupId}/lessons/${lesson.id}`;
        return (
          <li key={lesson.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[11rem_1fr_auto] sm:items-center">
            <time className="tnum text-small" dateTime={lesson.startsAt.toISOString()}>
              {withDay ? fmtDay(lesson.startsAt) + ", " : ""}
              {fmtTime(lesson.startsAt)}
            </time>
            <div className="min-w-0">
              <div className="text-small">{groupName}</div>
              <div className="truncate text-micro text-muted">{lesson.topic ?? "Тема не задана"}</div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {meetingUrl && soon ? (
                <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center bg-blue px-3 text-small font-medium text-chalk hover:bg-blue-deep">
                  Открыть урок
                </a>
              ) : null}
              {started ? (
                marked >= students && students > 0 ? (
                  <Badge>Отмечено</Badge>
                ) : (
                  <ButtonLink href={href} tone={meetingUrl && soon ? "secondary" : "primary"} className="min-h-9 px-3" data-tour="attendance-mark">
                    Отметить · {marked}/{students}
                  </ButtonLink>
                )
              ) : null}
              <Link href={href} className="text-small text-muted hover:text-chalk" data-tour="lesson-plan">
                План
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ── Ученик ──────────────────────────────────────────────────────── */

export async function StudentDashboard({ ctx }: { ctx: SchoolContext }) {
  const sid = ctx.school.id;
  const [s, history, mocks, drafts, goal] = await Promise.all([
    studentSummary(sid, ctx.user.id),
    writingScoreHistory(sid, ctx.user.id),
    latestMockScores(sid, ctx.user.id),
    listState("draft:homework:"),
    goalView(ctx.user.id, sid),
  ]);
  const attPct = pct(s.att30.came, s.att30.total);
  const due = [...s.homework.overdue, ...s.homework.open].slice(0, 6);
  const draftWords = new Map(drafts.map((d) => [d.key.split(":").at(-1)!, typeof d.value === "string" ? countWords(d.value) : 0]));
  const scored = history.filter((h) => h.overall != null || Object.values(h.criteria).some((v) => v != null));
  const latestMock = mocks.latest;

  return (
    <div className="space-y-8">
      <ResumeCard ctx={ctx} />

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr] [&>*]:min-w-0">
        <section className="border border-rule bg-ink-2 p-5" data-tour="next-lesson">
          <h2 className="u-label text-muted">Следующий урок</h2>
          {s.next ? (
            <div className="mt-3 space-y-3">
              <p className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{fmtDateTime(s.next.lesson.startsAt)}</p>
              <p className="text-small text-muted">
                {s.next.groupName}
                {s.next.lesson.topic ? ` · ${s.next.lesson.topic}` : ""}
              </p>
              {s.next.meetingUrl ? (
                <a
                  href={s.next.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-chalk hover:bg-blue-deep"
                >
                  Войти на урок
                </a>
              ) : (
                <p className="text-micro text-muted">Ссылку на урок пришлёт преподаватель.</p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-small text-muted">Уроков в расписании пока нет.</p>
          )}
        </section>
        <Stat
          label="Посещаемость, 30 дней"
          value={attPct == null ? "—" : `${attPct}%`}
          hint={s.att30.total ? `посещено ${s.att30.came} из ${s.att30.total}${s.att30.absent ? ` · пропусков: ${s.att30.absent}` : ""}` : "Отметок пока нет"}
        />
      </div>

      {/* Цель и прогноз + ошибки к повторению (учебная петля, src/features/learning) */}
      <div className="grid gap-3 lg:grid-cols-[2fr_1fr] [&>*]:min-w-0">
        <GoalPanel view={goal} who={{ self: true }} variant="compact" editSlug={ctx.school.slug} moreHref="/progress" />
        <ReviewDueCard userId={ctx.user.id} schoolId={sid} href="/practice" />
      </div>

      <Panel title="Домашка" aside={<Link href="/homework" className="text-small text-muted hover:text-chalk" data-tour="hw-list">Вся домашка</Link>}>
        <Question>Что сдать и к какому сроку?</Question>
        {due.length ? (
          <ul className="divide-y divide-rule border border-rule">
            {due.map((h) => {
              const late = h.assignment.dueAt && h.assignment.dueAt.getTime() < requestTime();
              const words = draftWords.get(h.assignment.id);
              return (
                <li key={h.assignment.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/homework/${h.assignment.id}`} className="link-rule text-small">
                    {h.assignment.title}
                  </Link>
                  <span className="flex flex-wrap items-center gap-3 text-micro text-muted">
                    {KIND_LABEL[h.assignment.kind]}
                    {h.assignment.dueAt ? <span className="tnum">до {fmtDateTime(h.assignment.dueAt)}</span> : null}
                    {words != null ? <Badge tone="blue">Черновик · {words} слов</Badge> : null}
                    {late ? <Badge tone="alert">Просрочено</Badge> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-small text-muted">Всё сдано.</p>
        )}
      </Panel>

      <SpeakingLiveCard ctx={ctx} />

      <Panel title="Динамика баллов Writing" aside={<Link href="/progress" className="text-small text-muted hover:text-chalk">Прогресс</Link>}>
        <Question>Растёт ли балл и какой критерий тянет вниз? Оценки преподавателя по каждой проверенной работе.</Question>
        {scored.length >= 2 ? (
          <div className="space-y-4">
            <ScoreTrend
              dates={scored.map((h) => h.at.toISOString())}
              titles={scored.map((h) => h.title)}
              series={[
                { key: "overall", label: "Общий", hint: "Общий балл", values: scored.map((h) => h.overall) },
                ...WRITING_CRITERIA.map((k) => ({ key: k, label: CRITERION_SHORT[k], hint: CRITERION_RU[k], values: scored.map((h) => h.criteria[k] ?? null) })),
              ]}
            />
            <TableView
              head={["Дата", "Работа", "Общий", ...WRITING_CRITERIA.map((k) => CRITERION_SHORT[k])]}
              rows={[...scored].reverse().map((h) => [fmtDay(h.at), h.title, h.overall ?? "—", ...WRITING_CRITERIA.map((k) => h.criteria[k] ?? "—")])}
            />
          </div>
        ) : (
          <p className="text-small text-muted">
            {scored.length === 1
              ? `Пока одна проверенная работа: общий балл ${scored[0].overall ?? "—"}. После второй здесь появится динамика.`
              : "Когда преподаватель опубликует проверки ваших эссе, здесь появится динамика по каждому критерию."}
          </p>
        )}
      </Panel>

      <DailySpeakingHistory slug={ctx.school.slug} limit={5} />

      <div className="grid gap-3 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Последняя проверка">
          {s.latestFeedback?.body ? (
            <div className="space-y-2">
              <p className="tnum font-[family-name:var(--font-display)] text-h2 font-bold">{s.latestFeedback.body.overall.toFixed(1)}</p>
              <p className="text-small">{s.latestFeedback.title}</p>
              {teacherSummary(s.latestFeedback.body.summary) ? <p className="line-clamp-3 text-small text-muted">{s.latestFeedback.body.summary}</p> : null}
              <Link href={s.latestFeedback.href ?? "/progress"} className="link-rule text-small">
                Открыть разбор
              </Link>
            </div>
          ) : (
            <p className="text-small text-muted">Проверенных работ пока нет.</p>
          )}
        </Panel>
        <Panel title="Пробные экзамены">
          {latestMock ? (
            <div className="space-y-3">
              <p className="text-small">
                {latestMock.title}
                {latestMock.at ? <span className="tnum text-muted"> · {fmtDay(latestMock.at)}</span> : null}
              </p>
              <dl className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {latestMock.parts.map((p) => (
                  <div key={p.key}>
                    <dt className="text-micro text-muted">{p.label}</dt>
                    <dd className="tnum font-[family-name:var(--font-display)] text-h4 font-bold">{p.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-micro text-muted">Оценочный балл по формату экзамена.</p>
              <ButtonLink href="/tests" tone="secondary" className="min-h-9 px-3">
                Пройти ещё
              </ButtonLink>
            </div>
          ) : (
            <>
              <p className="text-small text-muted">Пройдите один раздел за 20–60 минут — здесь появится оценочный балл.</p>
              <ButtonLink href="/tests" tone="secondary" className="mt-4">
                Выбрать раздел
              </ButtonLink>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ── Родитель ────────────────────────────────────────────────────── */

/** Уровень IELTS простыми словами — для родителя. */
function bandWords(b: number) {
  const words = ["начальный", "начальный", "начальный", "начальный", "ограниченный", "средний", "уверенный", "хороший", "очень хороший", "экспертный"];
  const base = Math.max(0, Math.min(9, Math.floor(b)));
  const w = words[base];
  return b - base >= 0.5 && base < 9 ? `${w} уровень, ближе к «${words[base + 1]}»` : `${w} уровень`;
}

/** Служебный текст AI (демо-режим, названия моделей) родителю не показываем. */
const SERVICE_TEXT = /демо-режим|заглушк|ANTHROPIC|API_KEY|claude|gpt|openai|модел|\bAI\b|искусственн/i;
const teacherSummary = (s: string | undefined) => (s && !SERVICE_TEXT.test(s) ? s : null);

export async function ParentDashboard({ ctx }: { ctx: SchoolContext }) {
  const kids = await childrenOf(ctx);
  if (!kids.length) {
    return (
      <div className="space-y-8">
        <EmptyState title="Ребёнок ещё не привязан">Попросите администратора школы прислать ссылку-приглашение для родителя этого ученика.</EmptyState>
      </div>
    );
  }
  const sid = ctx.school.id;
  const monthStart = startOfLocalMonth();
  const month = currentMonth();
  const monthName = new Intl.DateTimeFormat("ru-RU", { month: "long", timeZone: "Asia/Almaty" }).format(new Date());
  const data = await Promise.all(
    kids.map(async (k) => {
      const [att, hw, fb, summary, goal] = await Promise.all([
        attendanceStats(sid, k.id, monthStart),
        homeworkMonth(sid, k.id, monthStart),
        publishedFeedback(sid, k.id, 3),
        studentSummary(sid, k.id),
        goalView(k.id, sid),
      ]);
      return { att, hw, fb, next: summary.next, goal };
    }),
  );

  return (
    <div className="space-y-8">
      <ResumeCard ctx={ctx} />
      {kids.map((kid, i) => {
        const { att, hw, fb, next, goal } = data[i];
        const goalText = goal.goal ? forecastText(goal, { self: false, name: kid.name }) : null;
        const attPct = pct(att.came, att.total);
        const latest = fb.find((f) => f.body);
        const crit = latest?.body
          ? (Object.entries(latest.body.criteria ?? {}) as [string, number][]).filter(([, v]) => Number.isFinite(v))
          : [];
        const critNamed = crit
          .map(([k, v]) => ({ k: k === "TA" ? "TR" : k, v }))
          .filter((c): c is { k: WritingCriterion; v: number } => (WRITING_CRITERIA as readonly string[]).includes(c.k))
          .sort((a, b) => WRITING_CRITERIA.indexOf(a.k) - WRITING_CRITERIA.indexOf(b.k));
        const minV = Math.min(...critNamed.map((c) => c.v));
        const lowest = critNamed.filter((c) => c.v === minV);
        // Называем слабый критерий, только если он один такой.
        const weakest = critNamed.length > 1 && lowest.length === 1 ? lowest[0] : null;
        const note = teacherSummary(latest?.body?.summary);
        return (
          <Fragment key={kid.id}>
          <section className="border border-rule">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-ink-2 px-5 py-4" data-tour="child-header">
              <h2 className="font-[family-name:var(--font-display)] text-h3 font-bold">{kid.name}</h2>
              <div className="flex flex-wrap items-center gap-4">
                <a href={`/api/reports/student/${encodeURIComponent(kid.id)}?month=${month}`} target="_blank" rel="noopener" className="link-rule text-small">
                  Отчёт за {monthName} (PDF)
                </a>
                <Link href="/reports" className="text-small text-muted hover:text-chalk">
                  Все отчёты
                </Link>
              </div>
            </header>
            <div className="grid grid-cols-1 gap-[1px] bg-rule sm:grid-cols-3">
              <div className="bg-ink p-5" data-tour="parent-attendance">
                <p className="u-label text-muted">Посещаемость, {monthName}</p>
                <p className="tnum mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">{attPct == null ? "—" : `${attPct}%`}</p>
                <p className="mt-2 text-micro text-muted">
                  {att.total
                    ? `был на ${att.came} из ${att.total} уроков${att.absent ? ` · пропусков: ${att.absent}` : ""}${att.late ? ` · опозданий: ${att.late}` : ""}${att.excused ? ` · по уважительной: ${att.excused}` : ""}`
                    : "В этом месяце отметок ещё нет"}
                </p>
              </div>
              <div className="bg-ink p-5">
                <p className="u-label text-muted">Домашка, {monthName}</p>
                <p className="tnum mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">{hw.due ? `${hw.done}/${hw.due}` : "—"}</p>
                <p className="mt-2 text-micro text-muted">
                  {hw.due ? `сдано в срок: ${hw.onTime}${hw.due - hw.done ? ` · не сдано: ${hw.due - hw.done}` : ""}` : "Сроков в этом месяце ещё не было"}
                  {hw.open ? ` · впереди заданий: ${hw.open}` : ""}
                </p>
              </div>
              <div className="bg-ink p-5">
                <p className="u-label text-muted">Следующий урок</p>
                <p className="tnum mt-3 font-[family-name:var(--font-display)] text-h4 font-bold">{next ? fmtDateTime(next.lesson.startsAt) : "—"}</p>
                <p className="mt-2 text-micro text-muted">{next ? next.groupName : "Уроков в расписании нет"}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-rule px-5 py-4" data-testid="parent-goal">
              <p className="text-small">
                <span className="u-label mr-3 text-muted">Цель</span>
                {goal.goal ? (
                  <>
                    {EXAM_SCALE[goal.goal.exam].label} {fmtScore(goal.goal.exam, goal.goal.target)}
                    <span className="text-muted"> · прогноз: </span>
                    <b className="font-medium">{goalText!.headline}</b>
                    <span className="text-muted"> ({goalText!.label})</span>
                  </>
                ) : (
                  <span className="text-muted">ребёнок ещё не поставил цель</span>
                )}
              </p>
              <Link href={`/progress/${encodeURIComponent(kid.id)}`} className="link-rule text-small">
                Прогресс и прогноз
              </Link>
            </div>
            <div className="border-t border-rule p-5" data-tour="parent-feedback">
              <h3 className="u-label text-muted">Последняя оценка преподавателя</h3>
              {latest?.body ? (
                <div className="mt-3 space-y-2">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="tnum font-[family-name:var(--font-display)] text-h2 font-bold">{latest.body.overall.toFixed(1)}</span>
                    <span className="text-small">из 9 — {bandWords(latest.body.overall)}</span>
                  </p>
                  <p className="text-small text-muted">
                    {latest.title}
                    {latest.publishedAt ? <span className="tnum"> · {fmtDay(latest.publishedAt)}</span> : null}
                  </p>
                  {critNamed.length ? (
                    <p className="text-small">
                      По критериям: {critNamed.map((c) => `${CRITERION_RU[c.k]} ${c.v}`).join(", ")}.
                      {weakest ? ` Сейчас слабее всего — ${CRITERION_RU[weakest.k]}.` : ""}
                    </p>
                  ) : null}
                  {note ? (
                    <blockquote className="border-l-2 border-rule-strong pl-4 text-small text-muted">{note}</blockquote>
                  ) : null}
                  {fb.length > 1 ? (
                    <p className="text-micro text-muted">
                      Предыдущие:{" "}
                      {fb
                        .slice(1)
                        .filter((f) => f.body)
                        .map((f) => `${f.body!.overall.toFixed(1)} (${f.publishedAt ? fmtDay(f.publishedAt) : f.title})`)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-small text-muted">Преподаватель ещё не опубликовал ни одной оценки. Оценка появится здесь сразу после публикации.</p>
              )}
            </div>
          </section>
          <DailySpeakingHistory slug={ctx.school.slug} studentId={kid.id} limit={5} />
          </Fragment>
        );
      })}
    </div>
  );
}

export function greeting(name: string) {
  const h = localParts(new Date()).hh;
  const part = h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер";
  return `${part}, ${name.split(" ")[0]}`;
}
