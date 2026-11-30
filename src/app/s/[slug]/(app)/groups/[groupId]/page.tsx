import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, EmptyState, Field, Input, PageHeader, Panel, Select, TabLinks, Table, cx } from "@/components/app/ui";
import type { AttendanceStatus } from "@/lib/db/schema";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { addGroupMember, addLesson, createAssignment, generateLessons, removeGroupMember, updateGroup } from "@/features/classroom/actions";
import { isAdmin, staffGroup } from "@/features/classroom/access";
import { AssignmentForm } from "@/features/classroom/components/AssignmentForm";
import { AttendanceMarker } from "@/features/classroom/components/AttendanceMarker";
import { ActionButton, ActionForm, ConfirmForm, SubmitButton } from "@/features/classroom/components/forms";
import { GroupForm } from "@/features/classroom/components/GroupForm";
import { KIND_LABEL, PROGRAM_LABEL, SUBMISSION_LABEL } from "@/features/classroom/labels";
import {
  availableTests,
  groupAssignments,
  groupLessons,
  groupRoster,
  groupSubmissions,
  lessonAttendance,
  listSchoolStudents,
  listStaff,
} from "@/features/classroom/queries";
import { fmtDateTime, fmtDay, fmtTime, WEEKDAYS, requestTime } from "@/features/classroom/time";

const TABS = [
  { id: "students", label: "Ученики" },
  { id: "lessons", label: "Уроки и посещаемость" },
  { id: "assignments", label: "Задания" },
  { id: "settings", label: "Настройки" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; groupId: string }>;
  searchParams: Promise<{ lesson?: string; tab?: string; new?: string }>;
}) {
  const { slug, groupId } = await params;
  const sp = await searchParams;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const g = await staffGroup(ctx, groupId);
  if (!g) notFound();
  const admin = isAdmin(ctx.role);

  // Посещаемость — главное действие преподавателя, поэтому у него группа открывается на уроках
  const tabs = TABS.filter((t) => t.id !== "settings" || admin);
  const asked = tabs.find((t) => t.id === sp.tab)?.id;
  const tab: Tab = asked ?? (sp.lesson ? "lessons" : admin ? "students" : "lessons");

  const [roster, lessons, assignments, submissions, schoolStudents, tests, staff] = await Promise.all([
    groupRoster(g.id),
    groupLessons(g.id),
    groupAssignments(g.id),
    groupSubmissions(g.id),
    // Добавлять учеников в группу может только владелец/админ — преподавателю список школы не нужен.
    admin ? listSchoolStudents(ctx.school.id) : Promise.resolve([]),
    availableTests(ctx.school.id),
    admin ? listStaff(ctx.school.id) : Promise.resolve([]),
  ]);
  const teacher = staff.find((s) => s.id === g.teacherId) ?? (g.teacherId === ctx.user.id ? { name: ctx.user.name } : null);

  // Урок для отметки: из адреса, иначе последний начавшийся, иначе ближайший
  const now = requestTime();
  const started = lessons.filter((l) => l.lesson.startsAt.getTime() <= now);
  const selected =
    lessons.find((l) => l.lesson.id === sp.lesson) ?? started.at(-1) ?? lessons.find((l) => l.lesson.startsAt.getTime() > now) ?? null;
  const marks = selected && tab === "lessons" ? await lessonAttendance(selected.lesson.id) : [];
  const markMap = Object.fromEntries(marks.map((m) => [m.studentId, m.status])) as Record<string, AttendanceStatus>;

  const inGroup = new Set(roster.map((r) => r.id));
  const candidates = schoolStudents.filter((s) => !inGroup.has(s.id));
  const full = roster.length >= g.maxStudents;
  const subMap = new Map(submissions.map((s) => [`${s.assignmentId}:${s.studentId}`, s]));
  const gridAssignments = assignments.slice(0, 8);
  const href = (t: Tab) => `/groups/${g.id}?tab=${t}`;
  const counts: Partial<Record<Tab, number>> = { students: roster.length, lessons: lessons.length, assignments: assignments.length };

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/groups", label: admin ? "Все группы" : "Мои группы" }}
        title={g.name}
        lede={
          <>
            {PROGRAM_LABEL[g.program]}
            {g.level ? ` · ${g.level}` : ""} · {teacher ? `преподаватель ${teacher.name}` : "преподаватель не назначен"} ·{" "}
            <span className="tnum">
              {roster.length} из {g.maxStudents} мест
            </span>
          </>
        }
        actions={
          g.meetingUrl ? (
            <a href={g.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-white hover:bg-blue-deep">
              Ссылка на урок ↗
            </a>
          ) : null
        }
      />

      <TabLinks label="Разделы группы" active={tab} items={tabs.map((t) => ({ id: t.id, label: t.label, href: href(t.id), count: counts[t.id] }))} />

      {tab === "students" ? (
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <Panel title={`Ученики · ${roster.length} из ${g.maxStudents}`} flush>
            {roster.length ? (
              <ul className="divide-y divide-rule">
                {roster.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <div className="min-w-0">
                      <Link href={`/progress/${s.id}`} className="text-small font-medium hover:underline">
                        {s.name}
                      </Link>
                      <div className="truncate text-micro text-muted">{s.phone ?? s.email}</div>
                    </div>
                    <ConfirmForm action={removeGroupMember.bind(null, slug, g.id, s.id)} confirm={`Убрать ${s.name} из группы?`}>
                      Убрать
                    </ConfirmForm>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4 sm:p-5">
                <EmptyState
                  title="В группе пока никого"
                  action={admin ? <ButtonLink href="/people">Пригласить учеников</ButtonLink> : undefined}
                >
                  {admin
                    ? "Добавьте ученика школы справа или отправьте ссылку-приглашение — он зарегистрируется и сразу попадёт в группу."
                    : "Учеников добавляет администратор школы."}
                </EmptyState>
              </div>
            )}
          </Panel>
          {admin ? (
            <Panel title="Добавить ученика">
              {full ? (
                <p className="text-small text-muted">
                  Группа заполнена. Чтобы добавить ученика, увеличьте число мест во вкладке{" "}
                  <Link href={href("settings")} className="link-rule">
                    «Настройки»
                  </Link>
                  .
                </p>
              ) : candidates.length ? (
                <ActionForm action={addGroupMember.bind(null, slug, g.id)}>
                  <Field label="Ученик школы">
                    <Select name="studentId" required defaultValue="">
                      <option value="" disabled>
                        Выберите ученика
                      </option>
                      {candidates.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <SubmitButton tone="secondary" pendingLabel="Добавляем…">
                    Добавить в группу
                  </SubmitButton>
                </ActionForm>
              ) : (
                <p className="text-small text-muted">Все ученики школы уже в группе.</p>
              )}
              <p className="mt-5 border-t border-rule pt-4 text-small text-muted">
                Нового ученика —{" "}
                <Link href="/people" className="link-rule">
                  ссылкой-приглашением
                </Link>{" "}
                в разделе «Люди».
              </p>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {tab === "lessons" ? (
        <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
          <section id="attendance" className="scroll-mt-24 lg:col-start-2 lg:row-start-1">
            <Panel title={selected ? `Посещаемость · ${fmtDateTime(selected.lesson.startsAt)}` : "Посещаемость"}>
              {selected && roster.length ? (
                <AttendanceMarker
                  key={selected.lesson.id}
                  slug={slug}
                  lessonId={selected.lesson.id}
                  students={roster.map(({ id, name }) => ({ id, name }))}
                  marks={markMap}
                />
              ) : selected ? (
                <p className="text-small text-muted">В группе нет учеников — отмечать некого.</p>
              ) : (
                <p className="text-small text-muted">Уроков пока нет. Создайте их по расписанию ниже.</p>
              )}
            </Panel>
          </section>

          <Panel title={`Уроки · ${lessons.length}`} flush className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {lessons.length ? (
              <Table head={["Когда", "Тема", "Отмечено", ""]}>
                {lessons.map(({ lesson, marked }) => {
                  const isSel = selected?.lesson.id === lesson.id;
                  const past = lesson.startsAt.getTime() <= now;
                  return (
                    <tr key={lesson.id} className={cx(isSel && "bg-surface-2 shadow-[inset_3px_0_0_var(--color-blue)]")}>
                      <td className="tnum whitespace-nowrap">
                        {fmtDay(lesson.startsAt)}, {fmtTime(lesson.startsAt)}
                        <span className="ml-2 text-micro text-muted">{lesson.durationMin} мин</span>
                      </td>
                      <td className="max-w-xs truncate">{lesson.topic ?? <span className="text-muted">Без темы</span>}</td>
                      <td className="tnum">
                        {past || marked ? (
                          marked < roster.length && past ? (
                            <span className="text-alert-text">
                              {marked}/{roster.length}
                            </span>
                          ) : (
                            `${marked}/${roster.length}`
                          )
                        ) : (
                          <span className="text-muted">впереди</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <span className="inline-flex gap-1">
                          <Link
                            href={`/groups/${g.id}?tab=lessons&lesson=${lesson.id}#attendance`}
                            scroll={false}
                            aria-current={isSel ? "true" : undefined}
                            className="inline-flex min-h-9 items-center px-2 text-small text-muted hover:text-chalk aria-[current=true]:font-medium aria-[current=true]:text-chalk"
                          >
                            Отметить
                          </Link>
                          <Link href={`/groups/${g.id}/lessons/${lesson.id}`} className="inline-flex min-h-9 items-center px-2 text-small text-muted hover:text-chalk">
                            План
                          </Link>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <div className="p-4 sm:p-5">
                <EmptyState
                  title="Уроков пока нет"
                  action={
                    <ActionButton tone="primary" action={generateLessons.bind(null, slug, g.id)} pendingLabel="Создаём…">
                      Создать уроки по расписанию
                    </ActionButton>
                  }
                >
                  {g.schedule.length ? "Уроки появятся на 4 недели вперёд по дням из расписания." : "Сначала задайте расписание группы — или добавьте урок вручную."}
                </EmptyState>
              </div>
            )}
          </Panel>

          <Panel title="Расписание" className="lg:col-start-2 lg:row-start-2">
            {g.schedule.length ? (
              <ul className="divide-y divide-rule border border-rule">
                {g.schedule.map((s, i) => (
                  <li key={i} className="tnum flex justify-between px-4 py-2 text-small">
                    <span>{WEEKDAYS[s.weekday - 1]}</span>
                    <span>
                      {s.time} · {s.durationMin} мин
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-muted">
                Расписание не задано
                {admin ? (
                  <>
                    {" "}
                    —{" "}
                    <Link href={href("settings")} className="link-rule">
                      задать в настройках
                    </Link>
                  </>
                ) : null}
                .
              </p>
            )}
            <div className="mt-4">
              <ActionButton action={generateLessons.bind(null, slug, g.id)} pendingLabel="Создаём…">
                Создать уроки на 4 недели вперёд
              </ActionButton>
            </div>
            <details className="mt-4 border-t border-rule pt-4">
              <summary className="cursor-pointer text-small text-muted hover:text-chalk">Добавить урок вне расписания</summary>
              <ActionForm action={addLesson.bind(null, slug, g.id)} className="mt-4">
                <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                  <Field label="Дата и время">
                    <Input name="startsAt" type="datetime-local" required />
                  </Field>
                  <Field label="Минут">
                    <Input name="durationMin" type="number" min={15} max={240} defaultValue={90} />
                  </Field>
                </div>
                <Field label="Тема" hint="Необязательно">
                  <Input name="topic" maxLength={200} />
                </Field>
                <SubmitButton tone="secondary" pendingLabel="Добавляем…">
                  Добавить урок
                </SubmitButton>
              </ActionForm>
            </details>
          </Panel>
        </div>
      ) : null}

      {tab === "assignments" ? (
        <div className="space-y-6">
          {sp.new ? (
            <Panel title="Новое задание" aside={<Link href={href("assignments")} className="text-small text-muted hover:text-chalk">Отмена</Link>}>
              <AssignmentForm action={createAssignment.bind(null, slug, g.id)} tests={tests} />
            </Panel>
          ) : (
            <div className="flex justify-end">
              <ButtonLink href={`${href("assignments")}&new=1`} scroll={false} data-tour="assignment-new">
                + Новое задание
              </ButtonLink>
            </div>
          )}

          <Panel title={`Задания · ${assignments.length}`} flush>
            {assignments.length ? (
              <Table head={["Задание", "Тип", "Срок", "Сдали"]}>
                {assignments.map(({ assignment: a, testTitle }) => {
                  const done = roster.filter((s) => subMap.has(`${a.id}:${s.id}`)).length;
                  return (
                    <tr key={a.id}>
                      <td>
                        {a.title}
                        {testTitle ? <div className="text-micro text-muted">{testTitle}</div> : null}
                      </td>
                      <td className="whitespace-nowrap">{KIND_LABEL[a.kind]}</td>
                      <td className="tnum whitespace-nowrap">{a.dueAt ? fmtDateTime(a.dueAt) : "—"}</td>
                      <td className="tnum">
                        {done}/{roster.length}
                      </td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <div className="p-4 sm:p-5">
                <EmptyState
                  title="Заданий пока нет"
                  action={sp.new ? undefined : <ButtonLink href={`${href("assignments")}&new=1`} scroll={false}>Задать домашку</ButtonLink>}
                >
                  Эссе, запись Speaking, файл или пробный тест. Ученики увидят задание у себя сразу после создания.
                </EmptyState>
              </div>
            )}
          </Panel>

          {gridAssignments.length && roster.length ? (
            <Panel title="Кто что сдал" flush>
              <div className="scroll-x-hint overflow-x-auto">
                <table className="w-full border-collapse text-small">
                  <thead>
                    <tr className="border-b border-rule bg-surface-2 text-left">
                      <th scope="col" className="u-label sticky left-0 bg-surface-2 px-4 py-3 font-medium text-muted">
                        Ученик
                      </th>
                      {gridAssignments.map(({ assignment: a }) => (
                        <th key={a.id} scope="col" className="max-w-40 min-w-28 px-4 py-3 align-bottom font-normal text-muted" title={a.title}>
                          <span className="line-clamp-2 text-micro">{a.title}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((s) => (
                      <tr key={s.id} className="border-b border-rule last:border-0">
                        <th scope="row" className="sticky left-0 whitespace-nowrap bg-ink-2 px-4 py-2 text-left font-normal">
                          {s.name}
                        </th>
                        {gridAssignments.map(({ assignment: a }) => {
                          const sub = subMap.get(`${a.id}:${s.id}`);
                          const late = !sub && a.dueAt && a.dueAt.getTime() < now;
                          return (
                            <td key={a.id} className="px-4 py-2">
                              {sub ? (
                                sub.feedbackId ? (
                                  <Link href={`/review/${sub.feedbackId}`} className="link-rule text-micro">
                                    {SUBMISSION_LABEL[sub.status]}
                                  </Link>
                                ) : (
                                  <span className="text-micro">{SUBMISSION_LABEL[sub.status]}</span>
                                )
                              ) : late ? (
                                <Badge tone="alert">Нет</Badge>
                              ) : (
                                <span className="text-micro text-muted">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {tab === "settings" && admin ? (
        <Panel title="Настройки группы">
          <GroupForm
            action={updateGroup.bind(null, slug, g.id)}
            teachers={staff}
            submitLabel="Сохранить группу"
            defaults={{
              name: g.name,
              program: g.program,
              level: g.level,
              teacherId: g.teacherId,
              maxStudents: g.maxStudents,
              meetingUrl: g.meetingUrl,
              schedule: g.schedule,
            }}
          />
        </Panel>
      ) : null}
    </div>
  );
}
