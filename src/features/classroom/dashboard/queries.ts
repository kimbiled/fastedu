import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  assignment,
  attendance,
  feedback,
  group,
  groupMember,
  invite,
  lesson,
  membership,
  submission,
  test,
  testAttempt,
  user,
  type FeedbackBody,
} from "@/lib/db/schema";
import { listState } from "@/lib/user-state";
import type { SchoolContext } from "@/lib/tenant";
import { sectionTitle, STAGE_LABEL } from "@/features/mock/content";
import type { AttemptState } from "@/features/mock/types";
import { childIds, visibleGroupIds } from "../access";
import { countWords } from "../labels";
import { nextLessonFor, reviewQueue } from "../queries";
import { addDays, SCHOOL_TZ, startOfLocalDay, startOfLocalWeek } from "../time";

/**
 * Данные дашбордов. Все агрегаты считаются в SQL, каждый запрос ограничен
 * school_id, преподаватель видит только свои группы (visibleGroupIds).
 * Ничего не выдумываем: нет данных — виджет показывает пустое состояние.
 */

type Scope = string[] | "all";

/** `col in (...)` для raw SQL; пустой список — ложь. */
function inList(col: SQL | unknown, ids: string[]) {
  if (!ids.length) return sql`false`;
  return sql`${col} in (${sql.join(
    ids.map((i) => sql`${i}`),
    sql`, `,
  )})`;
}
const groupFilter = (col: unknown, scope: Scope) => (scope === "all" ? sql`true` : inList(col, scope));

const toDate = (v: unknown) => (v == null ? null : v instanceof Date ? v : new Date(String(v)));
const num = (v: unknown) => (v == null ? null : Number(v));

/* ── «Продолжить с места остановки» ─────────────────────────────── */

export type ResumeItem = {
  key: string;
  kind: "draft" | "attempt" | "lesson";
  title: string;
  detail: string;
  /** Когда сохранено / когда урок. */
  at: Date | null;
  href: string;
  action: string;
  /** Урок: внешняя ссылка на встречу. */
  meetingUrl?: string | null;
  /** Попытка: сколько минут осталось в текущем разделе (null — раздел не начат). */
  minutesLeft?: number | null;
};

type DraftRow = { key: string; value: unknown; updatedAt: string };

function parseDraftKey(key: string) {
  const [, kind, ...rest] = key.split(":");
  return { kind, rest };
}

/** Черновики текущего пользователя, которые относятся к этой школе, с понятными названиями. */
export async function draftItems(ctx: SchoolContext): Promise<ResumeItem[]> {
  const rows = (await listState("draft:")) as DraftRow[];
  if (!rows.length) return [];
  const sid = ctx.school.id;
  const by = (kind: string, sub?: string) =>
    rows.filter((r) => {
      const p = parseDraftKey(r.key);
      return p.kind === kind && (sub == null || p.rest[0] === sub);
    });
  const idOf = (r: DraftRow) => r.key.split(":").at(-1)!;

  const hw = by("homework");
  const reviews = by("review");
  const assignments = by("assignment", "new");
  const plans = by("lessonplan");
  const groups = by("group", "new").filter((r) => idOf(r) === ctx.school.slug);

  const [hwRows, revHw, revMock, grpRows, planRows] = await Promise.all([
    hw.length && ctx.role === "student"
      ? db
          .select({ id: assignment.id, title: assignment.title, dueAt: assignment.dueAt })
          .from(assignment)
          .innerJoin(groupMember, and(eq(groupMember.groupId, assignment.groupId), eq(groupMember.studentId, ctx.user.id)))
          .where(and(eq(assignment.schoolId, sid), inArray(assignment.id, hw.map(idOf))))
      : [],
    reviews.length
      ? db
          .select({ id: feedback.id, title: assignment.title, student: user.name, status: feedback.status })
          .from(feedback)
          .innerJoin(submission, eq(submission.id, feedback.submissionId))
          .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
          .innerJoin(user, eq(user.id, submission.studentId))
          .where(and(eq(feedback.schoolId, sid), inArray(feedback.id, reviews.map(idOf))))
      : [],
    reviews.length
      ? db
          .select({ id: feedback.id, title: test.title, student: user.name, status: feedback.status })
          .from(feedback)
          .innerJoin(testAttempt, eq(testAttempt.id, feedback.attemptId))
          .innerJoin(test, eq(test.id, testAttempt.testId))
          .innerJoin(user, eq(user.id, testAttempt.userId))
          .where(and(eq(feedback.schoolId, sid), isNull(feedback.submissionId), inArray(feedback.id, reviews.map(idOf))))
      : [],
    assignments.length
      ? db.select({ id: group.id, name: group.name }).from(group).where(and(eq(group.schoolId, sid), inArray(group.id, assignments.map(idOf))))
      : [],
    plans.length
      ? db
          .select({ id: lesson.id, groupId: lesson.groupId, startsAt: lesson.startsAt, groupName: group.name })
          .from(lesson)
          .innerJoin(group, eq(group.id, lesson.groupId))
          .where(and(eq(lesson.schoolId, sid), inArray(lesson.id, plans.map(idOf))))
      : [],
  ]);

  const items: ResumeItem[] = [];
  const at = (r: DraftRow) => new Date(r.updatedAt);
  const field = (v: unknown, k: string) => (v && typeof v === "object" && k in v ? String((v as Record<string, unknown>)[k] ?? "") : "");

  for (const r of hw) {
    const a = hwRows.find((x) => x.id === idOf(r));
    if (!a) continue;
    const words = typeof r.value === "string" ? countWords(r.value) : 0;
    items.push({ key: r.key, kind: "draft", title: a.title, detail: `Эссе · ${words} слов`, at: at(r), href: `/homework/${a.id}`, action: "Продолжить" });
  }
  for (const r of reviews) {
    const f = [...revHw, ...revMock].find((x) => x.id === idOf(r));
    if (!f) continue;
    items.push({
      key: r.key,
      kind: "draft",
      title: `Проверка: ${f.student}`,
      detail: `${f.title}${f.status === "published" ? " · правка опубликованной оценки" : ""}`,
      at: at(r),
      href: `/review/${f.id}`,
      action: "Продолжить проверку",
    });
  }
  for (const r of assignments) {
    const g = grpRows.find((x) => x.id === idOf(r));
    if (!g) continue;
    const t = field(r.value, "title");
    items.push({ key: r.key, kind: "draft", title: `Новое задание · ${g.name}`, detail: t ? `«${t}»` : "Без названия", at: at(r), href: `/groups/${g.id}?tab=assignments&new=1`, action: "Дописать" });
  }
  for (const r of plans) {
    const l = planRows.find((x) => x.id === idOf(r));
    if (!l) continue;
    const topic = field(r.value, "topic");
    items.push({
      key: r.key,
      kind: "draft",
      title: `План урока · ${l.groupName}`,
      detail: topic || "Тема не задана",
      at: at(r),
      href: `/groups/${l.groupId}/lessons/${l.id}`,
      action: "Дописать план",
    });
  }
  for (const r of groups) {
    const name = field(r.value, "name");
    items.push({ key: r.key, kind: "draft", title: "Новая группа", detail: name ? `«${name}»` : "Без названия", at: at(r), href: "/groups", action: "Дописать" });
  }
  return items.sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
}

/** Незаконченные пробные экзамены пользователя в этой школе. */
export async function attemptItems(ctx: SchoolContext): Promise<ResumeItem[]> {
  const rows = await db
    .select({ id: testAttempt.id, title: test.title, state: testAttempt.state, startedAt: testAttempt.startedAt })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(and(eq(testAttempt.userId, ctx.user.id), eq(testAttempt.schoolId, ctx.school.id), eq(testAttempt.status, "in_progress")))
    .orderBy(desc(testAttempt.startedAt))
    .limit(5);
  const now = Date.now();
  return rows.map((r) => {
    const st = r.state as Partial<AttemptState>;
    const stage = st.stages?.[st.current ?? 0];
    const left = stage?.deadline ? Math.max(0, Math.ceil((Date.parse(stage.deadline) - now) / 60_000)) : null;
    const label = stage ? STAGE_LABEL[stage.key] : "Раздел";
    const of = st.stages?.length ? ` · раздел ${Math.min((st.current ?? 0) + 1, st.stages.length)} из ${st.stages.length}` : "";
    return {
      key: `attempt:${r.id}`,
      kind: "attempt" as const,
      title: r.title,
      detail: `${label}${of}${stage?.deadline ? (left ? "" : " · время раздела вышло") : " · ещё не начат"}`,
      at: r.startedAt,
      href: `/tests/attempts/${r.id}`,
      action: stage?.deadline && !left ? "Открыть" : "Продолжить",
      minutesLeft: stage?.deadline ? left : null,
    };
  });
}

/** Ближайший урок для роли: ученик — свой, родитель — детей, сотрудник — своих групп. */
export async function nextLessonItems(ctx: SchoolContext): Promise<ResumeItem[]> {
  const sid = ctx.school.id;
  const fromNow = addDays(new Date(), -1 / 24);
  if (ctx.role === "student" || ctx.role === "parent") {
    const ids = ctx.role === "student" ? [ctx.user.id] : await childIds(ctx);
    const rows = await Promise.all(ids.map((id) => nextLessonFor(sid, id)));
    const seen = new Set<string>();
    return rows
      .filter((r): r is NonNullable<typeof r> => r != null)
      .filter((r) => !seen.has(r.lesson.id) && seen.add(r.lesson.id))
      .map((r) => ({
        key: `lesson:${r.lesson.id}`,
        kind: "lesson" as const,
        title: r.groupName,
        detail: r.lesson.topic ?? "Тема не задана",
        at: r.lesson.startsAt,
        href: ctx.role === "student" ? "/homework" : "/reports",
        action: "",
        meetingUrl: ctx.role === "student" ? r.meetingUrl : null,
      }));
  }
  const scope = await visibleGroupIds(ctx);
  if (scope !== "all" && !scope.length) return [];
  const [row] = await db
    .select({ lesson, groupName: group.name, meetingUrl: group.meetingUrl })
    .from(lesson)
    .innerJoin(group, eq(group.id, lesson.groupId))
    .where(and(eq(lesson.schoolId, sid), gte(lesson.startsAt, fromNow), scope === "all" ? undefined : inArray(lesson.groupId, scope)))
    .orderBy(asc(lesson.startsAt))
    .limit(1);
  if (!row) return [];
  return [
    {
      key: `lesson:${row.lesson.id}`,
      kind: "lesson",
      title: row.groupName,
      detail: row.lesson.topic ?? "Тема не задана",
      at: row.lesson.startsAt,
      href: `/groups/${row.lesson.groupId}/lessons/${row.lesson.id}`,
      action: "План и посещаемость",
      meetingUrl: row.meetingUrl,
    },
  ];
}

/* ── Владелец / админ ───────────────────────────────────────────── */

export type WeekPoint = { week: string; total: number; came: number };

/** Посещаемость по неделям (пн–вс по часам школы), последние `weeks` недель включая текущую. */
export async function attendanceByWeek(schoolId: string, scope: Scope, weeks = 8): Promise<WeekPoint[]> {
  const first = addDays(startOfLocalWeek(), -7 * (weeks - 1));
  const rows = await db.execute<{ week: string; total: number; came: number }>(sql`
    select to_char(date_trunc('week', ${lesson.startsAt} at time zone ${SCHOOL_TZ}), 'YYYY-MM-DD') as week,
           count(*)::int as total,
           count(*) filter (where ${attendance.status} in ('present','late'))::int as came
    from ${attendance}
    join ${lesson} on ${lesson.id} = ${attendance.lessonId}
    where ${lesson.schoolId} = ${schoolId}
      and ${lesson.startsAt} >= ${first.toISOString()}
      and ${groupFilter(lesson.groupId, scope)}
    group by 1
  `);
  const map = new Map(Array.from(rows).map((r) => [r.week, r]));
  return Array.from({ length: weeks }, (_, i) => {
    const d = addDays(first, 7 * i);
    // Понедельник по часам школы → 'YYYY-MM-DD'
    const local = new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
    const r = map.get(local);
    return { week: local, total: r?.total ?? 0, came: r?.came ?? 0 };
  });
}

export type OnTimeRow = { groupId: string; groupName: string; expected: number; submitted: number; onTime: number };

/**
 * Домашка в срок по группам: задания со сроком в окне [since, сейчас].
 * Ожидается сдача от каждого ученика, который был в группе к сроку (или всё равно сдал).
 */
export async function homeworkOnTime(schoolId: string, scope: Scope, since: Date): Promise<OnTimeRow[]> {
  const now = new Date().toISOString();
  const rows = await db.execute<{ group_id: string; group_name: string; expected: number; submitted: number; on_time: number }>(sql`
    select g.id as group_id, g.name as group_name,
           count(*)::int as expected,
           count(s.id)::int as submitted,
           count(s.id) filter (where s.submitted_at <= a.due_at)::int as on_time
    from ${assignment} a
    join ${group} g on g.id = a.group_id
    join ${groupMember} gm on gm.group_id = a.group_id
    left join ${submission} s on s.assignment_id = a.id and s.student_id = gm.student_id
    where a.school_id = ${schoolId} and g.school_id = ${schoolId}
      and a.due_at is not null and a.due_at <= ${now} and a.due_at >= ${since.toISOString()}
      and (gm.joined_at <= a.due_at or s.id is not null)
      and ${groupFilter(sql`g.id`, scope)}
    group by g.id, g.name
    order by g.name
  `);
  return Array.from(rows).map((r) => ({ groupId: r.group_id, groupName: r.group_name, expected: r.expected, submitted: r.submitted, onTime: r.on_time }));
}

/** Медиана часов от сдачи до публикации отзыва: последние 30 дней и 30 дней до них. */
export async function reviewTurnaround(schoolId: string, scope: Scope) {
  const rows = await db.execute<{ period: string; median_h: number | null; n: number }>(sql`
    select case when f.published_at >= now() - interval '30 days' then 'now' else 'prev' end as period,
           percentile_cont(0.5) within group (order by extract(epoch from (f.published_at - s.submitted_at)) / 3600)::float8 as median_h,
           count(*)::int as n
    from ${feedback} f
    join ${submission} s on s.id = f.submission_id
    join ${assignment} a on a.id = s.assignment_id
    where f.school_id = ${schoolId} and f.status = 'published' and f.published_at is not null
      and f.published_at >= now() - interval '60 days'
      and f.published_at >= s.submitted_at
      and ${groupFilter(sql`a.group_id`, scope)}
    group by 1
  `);
  const list = Array.from(rows);
  const cur = list.find((r) => r.period === "now");
  const prev = list.find((r) => r.period === "prev");
  return {
    medianHours: num(cur?.median_h),
    n: cur?.n ?? 0,
    prevMedianHours: num(prev?.median_h),
    prevN: prev?.n ?? 0,
  };
}

/** Очередь проверки: сколько, сколько ждут дольше 48 ч, самая старая. */
export async function reviewBacklog(ctx: SchoolContext) {
  const q = await reviewQueue(ctx);
  const now = Date.now();
  type Item = { id: string; href: string; student: string; title: string; since: Date; state: string };
  const items: Item[] = [
    ...q.fromSubmissions.map((r) => ({
      id: r.feedback.id,
      href: `/review/${r.feedback.id}`,
      student: r.studentName,
      title: r.title,
      since: r.feedback.createdAt,
      state: r.feedback.status,
    })),
    ...q.fromAttempts.map((r) => ({
      id: r.feedback.id,
      href: `/review/${r.feedback.id}`,
      student: r.studentName,
      title: r.title,
      since: r.feedback.createdAt,
      state: r.feedback.status,
    })),
    ...q.waiting.map((r) => ({ id: r.submissionId, href: "/review", student: r.studentName, title: r.title, since: r.submittedAt, state: "waiting" })),
  ].sort((a, b) => a.since.getTime() - b.since.getTime());
  return {
    items,
    total: items.length,
    over48: items.filter((i) => now - i.since.getTime() > 48 * 3600_000).length,
    oldest: items[0]?.since ?? null,
  };
}

/** Прошедшие уроки последних 14 дней без единой отметки — по преподавателям. */
export async function unmarkedLessons(schoolId: string, scope: Scope) {
  const rows = await db.execute<{ teacher: string | null; n: number; group_id: string; lesson_id: string }>(sql`
    select coalesce(u.name, 'Без преподавателя') as teacher, count(*) over (partition by g.teacher_id)::int as n,
           g.id as group_id, l.id as lesson_id
    from ${lesson} l
    join ${group} g on g.id = l.group_id
    left join ${user} u on u.id = g.teacher_id
    where l.school_id = ${schoolId}
      and l.starts_at < now() - (l.duration_min || ' minutes')::interval
      and l.starts_at >= now() - interval '14 days'
      and not exists (select 1 from ${attendance} at where at.lesson_id = l.id)
      and exists (select 1 from ${groupMember} gm where gm.group_id = g.id)
      and ${groupFilter(sql`g.id`, scope)}
    order by l.starts_at desc
  `);
  const byTeacher = new Map<string, { teacher: string; n: number; href: string }>();
  for (const r of rows) {
    if (!byTeacher.has(r.teacher ?? "")) byTeacher.set(r.teacher ?? "", { teacher: r.teacher ?? "", n: r.n, href: `/groups/${r.group_id}/lessons/${r.lesson_id}` });
  }
  return { total: rows.length, byTeacher: [...byTeacher.values()].sort((a, b) => b.n - a.n) };
}

export type RiskStudent = { id: string; name: string; groupId: string | null; groupName: string | null; reasons: string[] };

/**
 * Ученики в зоне риска:
 *  — две последние отметки подряд — «не был»;
 *  — было задание со сроком за 14 дней, а сдач за 14 дней нет;
 *  — баллы падают: последний опубликованный общий балл ниже среднего двух предыдущих на 0.5+.
 */
export async function studentsAtRisk(schoolId: string, scope: Scope): Promise<RiskStudent[]> {
  const [absences, silent, scores] = await Promise.all([
    db.execute<{ student_id: string; absent: number }>(sql`
      select student_id, count(*) filter (where status = 'absent')::int as absent
      from (
        select a.student_id, a.status, row_number() over (partition by a.student_id order by l.starts_at desc) as rn
        from ${attendance} a join ${lesson} l on l.id = a.lesson_id
        where l.school_id = ${schoolId} and ${groupFilter(sql`l.group_id`, scope)}
      ) t
      where rn <= 2
      group by student_id
      having count(*) = 2 and count(*) filter (where status = 'absent') = 2
    `),
    db.execute<{ student_id: string; due: number }>(sql`
      select gm.student_id, count(distinct a.id)::int as due
      from ${assignment} a
      join ${group} g on g.id = a.group_id and g.archived = false
      join ${groupMember} gm on gm.group_id = a.group_id
      where a.school_id = ${schoolId} and a.due_at is not null
        and a.due_at between now() - interval '14 days' and now()
        and gm.joined_at <= a.due_at
        and ${groupFilter(sql`g.id`, scope)}
        and not exists (
          select 1 from ${submission} s
          where s.student_id = gm.student_id and s.school_id = ${schoolId} and s.submitted_at >= now() - interval '14 days'
        )
      group by gm.student_id
    `),
    db.execute<{ student_id: string; overall: number; rn: number }>(sql`
      select student_id, overall, rn from (
        select s.student_id, (f.body->>'overall')::float8 as overall,
               row_number() over (partition by s.student_id order by f.published_at desc) as rn
        from ${feedback} f
        join ${submission} s on s.id = f.submission_id
        join ${assignment} a on a.id = s.assignment_id
        where f.school_id = ${schoolId} and f.status = 'published'
          and jsonb_typeof(f.body->'overall') = 'number'
          and ${groupFilter(sql`a.group_id`, scope)}
      ) t where rn <= 3
    `),
  ]);

  const reasons = new Map<string, string[]>();
  const add = (id: string, r: string) => reasons.set(id, [...(reasons.get(id) ?? []), r]);
  for (const r of absences) add(r.student_id, "Пропустил два последних урока подряд");
  for (const r of silent) add(r.student_id, `Нет сдач 2 недели (заданий со сроком: ${r.due})`);
  const byStudent = new Map<string, number[]>();
  for (const r of Array.from(scores).sort((a, b) => a.rn - b.rn)) byStudent.set(r.student_id, [...(byStudent.get(r.student_id) ?? []), r.overall]);
  for (const [id, s] of byStudent) {
    if (s.length === 3 && s[0] <= (s[1] + s[2]) / 2 - 0.5) add(id, `Баллы падают: ${s[2]} → ${s[1]} → ${s[0]}`);
  }
  const ids = [...reasons.keys()];
  if (!ids.length) return [];

  const people = await db
    .select({ id: user.id, name: user.name, groupId: group.id, groupName: group.name })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .leftJoin(groupMember, eq(groupMember.studentId, user.id))
    .leftJoin(group, and(eq(group.id, groupMember.groupId), eq(group.schoolId, schoolId), eq(group.archived, false)))
    .where(and(eq(membership.schoolId, schoolId), eq(membership.role, "student"), inArray(user.id, ids)));
  const out = new Map<string, RiskStudent>();
  for (const p of people) {
    const cur = out.get(p.id);
    if (cur && cur.groupId) continue;
    if (scope !== "all" && p.groupId && !scope.includes(p.groupId)) continue;
    out.set(p.id, { id: p.id, name: p.name, groupId: p.groupId, groupName: p.groupName, reasons: reasons.get(p.id) ?? [] });
  }
  return [...out.values()].sort((a, b) => b.reasons.length - a.reasons.length || a.name.localeCompare(b.name, "ru"));
}

/** Посещаемость по группам за период (для таблицы групп). */
export async function attendanceByGroup(schoolId: string, since: Date) {
  const rows = await db
    .select({
      groupId: lesson.groupId,
      total: sql<number>`count(*)::int`,
      came: sql<number>`count(*) filter (where ${attendance.status} in ('present','late'))::int`,
    })
    .from(attendance)
    .innerJoin(lesson, eq(lesson.id, attendance.lessonId))
    .where(and(eq(lesson.schoolId, schoolId), gte(lesson.startsAt, since)))
    .groupBy(lesson.groupId);
  return new Map(rows.map((r) => [r.groupId, r]));
}

/** Шаги «Запуска школы» — отмечаются сами по данным. */
export async function launchStatus(schoolId: string) {
  const [r] = await db.execute<{
    groups: number;
    first_group: string | null;
    teachers: number;
    teacher_invites: number;
    students: number;
    student_invites: number;
    assignments: number;
    published: number;
  }>(sql`
    select
      (select count(*)::int from ${group} where school_id = ${schoolId} and archived = false) as groups,
      (select id from ${group} where school_id = ${schoolId} and archived = false order by created_at limit 1) as first_group,
      (select count(*)::int from ${membership} where school_id = ${schoolId} and role = 'teacher') as teachers,
      (select count(*)::int from ${invite} where school_id = ${schoolId} and role = 'teacher') as teacher_invites,
      (select count(*)::int from ${membership} where school_id = ${schoolId} and role = 'student') as students,
      (select count(*)::int from ${invite} where school_id = ${schoolId} and role = 'student') as student_invites,
      (select count(*)::int from ${assignment} where school_id = ${schoolId}) as assignments,
      (select count(*)::int from ${feedback} where school_id = ${schoolId} and status = 'published') as published
  `);
  return r;
}

/* ── Преподаватель ───────────────────────────────────────────────── */

/** Уроки на эту неделю (пн–вс) с отметками, ссылкой на встречу. */
export async function staffWeekLessons(ctx: SchoolContext) {
  const scope = await visibleGroupIds(ctx);
  if (scope !== "all" && !scope.length) return [];
  const from = startOfLocalWeek();
  return db
    .select({
      lesson,
      groupName: group.name,
      meetingUrl: group.meetingUrl,
      marked: sql<number>`(select count(*)::int from ${attendance} where ${attendance.lessonId} = ${lesson.id})`,
      students: sql<number>`(select count(*)::int from ${groupMember} where ${groupMember.groupId} = ${group.id})`,
    })
    .from(lesson)
    .innerJoin(group, eq(group.id, lesson.groupId))
    .where(
      and(
        eq(lesson.schoolId, ctx.school.id),
        gte(lesson.startsAt, from),
        sql`${lesson.startsAt} < ${addDays(from, 7).toISOString()}`,
        scope === "all" ? undefined : inArray(lesson.groupId, scope),
      ),
    )
    .orderBy(asc(lesson.startsAt));
}

/** Writing-критерии: TA (Task 1) и TR (Task 2) — один столбец «TR/TA». */
export const WRITING_CRITERIA = ["TR", "CC", "LR", "GRA"] as const;
export type WritingCriterion = (typeof WRITING_CRITERIA)[number];
export const CRITERION_SHORT: Record<WritingCriterion, string> = { TR: "TR/TA", CC: "CC", LR: "LR", GRA: "GRA" };
export const CRITERION_RU: Record<WritingCriterion, string> = {
  TR: "ответ на задание",
  CC: "связность",
  LR: "лексика",
  GRA: "грамматика",
};

export type GroupCriteria = { groupId: string; groupName: string; works: number; avg: Partial<Record<WritingCriterion, number>> };

/** Средние по критериям Writing в группах за 90 дней — только опубликованные проверки. */
export async function groupCriteria(ctx: SchoolContext): Promise<GroupCriteria[]> {
  const scope = await visibleGroupIds(ctx);
  if (scope !== "all" && !scope.length) return [];
  const rows = await db.execute<{ group_id: string; group_name: string; crit: string; avg: number; works: number }>(sql`
    select g.id as group_id, g.name as group_name,
           case when c.key = 'TA' then 'TR' else c.key end as crit,
           avg(c.value::float8)::float8 as avg,
           count(distinct f.id)::int as works
    from ${feedback} f
    join ${submission} s on s.id = f.submission_id
    join ${assignment} a on a.id = s.assignment_id
    join ${group} g on g.id = a.group_id and g.archived = false
    cross join lateral jsonb_each_text(f.body->'criteria') c
    where f.school_id = ${ctx.school.id} and f.status = 'published'
      and a.kind in ('writing_task1', 'writing_task2')
      and f.published_at >= now() - interval '90 days'
      and c.value ~ '^[0-9]+(\\.[0-9]+)?$'
      and c.key in ('TA', 'TR', 'CC', 'LR', 'GRA')
      and ${groupFilter(sql`g.id`, scope)}
    group by g.id, g.name, 3
    order by g.name
  `);
  const out = new Map<string, GroupCriteria>();
  for (const r of rows) {
    const g = out.get(r.group_id) ?? { groupId: r.group_id, groupName: r.group_name, works: 0, avg: {} };
    g.avg[r.crit as WritingCriterion] = Math.round(r.avg * 10) / 10;
    g.works = Math.max(g.works, r.works);
    out.set(r.group_id, g);
  }
  return [...out.values()];
}

/** Частые слабые места: комментарии по критериям и повторяющиеся «что улучшить» (90 дней). */
export async function commonWeaknesses(ctx: SchoolContext) {
  const scope = await visibleGroupIds(ctx);
  if (scope !== "all" && !scope.length) return { byCriterion: [], repeated: [] };
  const where = sql`f.school_id = ${ctx.school.id} and f.status = 'published'
      and f.published_at >= now() - interval '90 days'
      and ${groupFilter(sql`a.group_id`, scope)}`;
  const [byCriterion, repeated] = await Promise.all([
    db.execute<{ crit: string; n: number }>(sql`
      select case when cm->>'criterion' = 'TA' then 'TR' else cm->>'criterion' end as crit, count(*)::int as n
      from ${feedback} f
      join ${submission} s on s.id = f.submission_id
      join ${assignment} a on a.id = s.assignment_id
      cross join lateral jsonb_array_elements(case when jsonb_typeof(f.body->'comments') = 'array' then f.body->'comments' else '[]'::jsonb end) cm
      where ${where} and coalesce(cm->>'criterion', '') <> ''
      group by 1
      order by 2 desc
    `),
    db.execute<{ text: string; n: number }>(sql`
      select min(btrim(imp)) as text, count(*)::int as n
      from ${feedback} f
      join ${submission} s on s.id = f.submission_id
      join ${assignment} a on a.id = s.assignment_id
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(f.body->'improvements') = 'array' then f.body->'improvements' else '[]'::jsonb end) imp
      where ${where} and btrim(imp) <> ''
      group by lower(btrim(imp))
      having count(*) >= 2
      order by 2 desc
      limit 5
    `),
  ]);
  return { byCriterion: Array.from(byCriterion), repeated: Array.from(repeated) };
}

/* ── Ученик и родитель ──────────────────────────────────────────── */

export type ScorePoint = { at: Date; overall: number | null; criteria: Partial<Record<WritingCriterion, number>>; title: string };

/** Опубликованные оценки Writing ученика (домашка и пробные), по времени. */
export async function writingScoreHistory(schoolId: string, studentId: string): Promise<ScorePoint[]> {
  const rows = await db.execute<{ at: string; body: FeedbackBody; title: string }>(sql`
    select coalesce(f.published_at, f.created_at) as at, f.body, a.title
    from ${feedback} f
    join ${submission} s on s.id = f.submission_id
    join ${assignment} a on a.id = s.assignment_id
    where f.school_id = ${schoolId} and s.student_id = ${studentId} and f.status = 'published'
      and a.kind in ('writing_task1', 'writing_task2') and f.body is not null
    union all
    select coalesce(f.published_at, f.created_at) as at, f.body, t.title || ' · Writing' as title
    from ${feedback} f
    join ${testAttempt} ta on ta.id = f.attempt_id
    join ${test} t on t.id = ta.test_id
    where f.school_id = ${schoolId} and ta.user_id = ${studentId} and f.status = 'published'
      and f.submission_id is null and f.target like 'writing%' and f.body is not null
    order by 1 asc
    limit 40
  `);
  return Array.from(rows).map((r) => {
    const c = r.body?.criteria ?? {};
    const pick = (k: string) => (typeof c[k] === "number" && Number.isFinite(c[k]) ? c[k] : undefined);
    return {
      at: toDate(r.at)!,
      overall: typeof r.body?.overall === "number" && Number.isFinite(r.body.overall) ? r.body.overall : null,
      criteria: { TR: pick("TR") ?? pick("TA"), CC: pick("CC"), LR: pick("LR"), GRA: pick("GRA") },
      title: r.title,
    };
  });
}

/** Последние результаты пробных экзаменов: IELTS и SAT отдельно. */
export type MockPart = { key: string; label: string; value: string };

const IELTS_PARTS = [["listening", "Listening"], ["reading", "Reading"], ["writing", "Writing"], ["speaking", "Speaking"], ["overall", "Overall"]] as const;
const SAT_PARTS = [["rw", "Reading and Writing"], ["math", "Math"], ["total", "Итог"]] as const;

/**
 * Последние пробники ученика в школе. parts — что показать на дашборде:
 * IELTS — баллы разделов; SAT — секции и итог; NUET/ЕНТ — доля баллов раздела
 * (ЕНТ — в пересчёте на 50), потому что сырые баллы зависят от длины пробника.
 */
export async function latestMockScores(schoolId: string, studentId: string) {
  const rows = await db
    .select({
      id: testAttempt.id,
      title: test.title,
      exam: test.exam,
      content: test.content,
      scores: testAttempt.scores,
      state: testAttempt.state,
      at: testAttempt.submittedAt,
      status: testAttempt.status,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(and(eq(testAttempt.userId, studentId), eq(testAttempt.schoolId, schoolId), sql`${testAttempt.status} <> 'in_progress'`, sql`${testAttempt.scores} is not null`))
    .orderBy(desc(testAttempt.submittedAt))
    .limit(10);
  const withParts = rows
    .map(({ content, state, ...r }) => {
      const sc = r.scores ?? {};
      let parts: MockPart[] = [];
      if (r.exam === "ielts_academic" || r.exam === "ielts_general") {
        parts = IELTS_PARTS.filter(([k]) => typeof sc[k] === "number").map(([k, label]) => ({ key: k, label, value: String(sc[k]) }));
      } else if (r.exam === "sat") {
        parts = SAT_PARTS.filter(([k]) => typeof sc[k] === "number").map(([k, label]) => ({ key: k, label, value: String(sc[k]) }));
      } else {
        const st = state as Partial<AttemptState>;
        const res = (st.results ?? {}) as Record<string, { correct: number; total: number } | undefined>;
        parts = (st.stages ?? [])
          .filter((x) => res[x.key] && res[x.key]!.total > 0)
          .map((x) => {
            const share = res[x.key]!.correct / res[x.key]!.total;
            return {
              key: x.key,
              label: sectionTitle(content, x.key),
              value: r.exam === "ent_english" ? `${Math.round(share * 50)} из 50` : `${Math.round(share * 100)}%`,
            };
          });
      }
      return { ...r, parts };
    })
    .filter((r) => r.parts.length);
  const isIeltsExam = (e: string) => e === "ielts_academic" || e === "ielts_general";
  return {
    ielts: withParts.filter((r) => isIeltsExam(r.exam)).slice(0, 2),
    sat: withParts.filter((r) => r.exam === "sat").slice(0, 2),
    other: withParts.filter((r) => !isIeltsExam(r.exam) && r.exam !== "sat").slice(0, 2),
    latest: withParts[0] ?? null,
  };
}

/** Домашка ребёнка за текущий месяц (срок в этом месяце и уже наступил): сдано, в срок. */
export async function homeworkMonth(schoolId: string, studentId: string, monthStart: Date) {
  const [r] = await db.execute<{ due: number; done: number; on_time: number; open: number }>(sql`
    select count(*) filter (where a.due_at <= now())::int as due,
           count(s.id) filter (where a.due_at <= now())::int as done,
           count(s.id) filter (where a.due_at <= now() and s.submitted_at <= a.due_at)::int as on_time,
           count(*) filter (where a.due_at > now() and s.id is null)::int as open
    from ${assignment} a
    join ${groupMember} gm on gm.group_id = a.group_id and gm.student_id = ${studentId}
    left join ${submission} s on s.assignment_id = a.id and s.student_id = ${studentId}
    where a.school_id = ${schoolId} and a.due_at >= ${monthStart.toISOString()}
  `);
  return { due: r?.due ?? 0, done: r?.done ?? 0, onTime: r?.on_time ?? 0, open: r?.open ?? 0 };
}

/** Начало месяца по часам школы. */
export function startOfLocalMonth() {
  const d = startOfLocalDay();
  const p = new Date(d.getTime() + 5 * 3600_000);
  return new Date(Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), 1) - 5 * 3600_000);
}


