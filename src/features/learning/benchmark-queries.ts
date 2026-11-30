import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { benchmarkTable, isImproving, type MetricKey, type SchoolMetric } from "./benchmarks";

/**
 * Агрегаты для анонимного сравнения. Считаются по школам, которые разрешили
 * участие (share_benchmarks), плюс школа смотрящего. Из БД уходят только
 * числа по school_id — без имён, учеников и групп; медиану и правило
 * «не меньше 3 других школ» применяет benchmarkTable().
 */

const schools = (viewer: string) => sql`(select id, share_benchmarks from school where share_benchmarks or id = ${viewer})`;

async function attendanceRates(viewer: string): Promise<SchoolMetric[]> {
  const rows = await db.execute<{ school_id: string; shares: boolean; total: number; came: number }>(sql`
    select s.id as school_id, s.share_benchmarks as shares,
           count(at.lesson_id)::int as total,
           count(at.lesson_id) filter (where at.status in ('present','late'))::int as came
    from ${schools(viewer)} s
    left join lesson l on l.school_id = s.id and l.starts_at >= now() - interval '30 days' and l.starts_at <= now()
    left join attendance at on at.lesson_id = l.id
    group by s.id, s.share_benchmarks
  `);
  return Array.from(rows).map((r) => ({ schoolId: r.school_id, shares: r.shares, n: r.total, value: r.total ? (r.came / r.total) * 100 : null }));
}

async function homeworkRates(viewer: string): Promise<SchoolMetric[]> {
  const rows = await db.execute<{ school_id: string; shares: boolean; expected: number; submitted: number }>(sql`
    select s.id as school_id, s.share_benchmarks as shares,
           count(gm.student_id)::int as expected,
           count(sub.id)::int as submitted
    from ${schools(viewer)} s
    left join assignment a on a.school_id = s.id and a.due_at is not null
         and a.due_at <= now() and a.due_at >= now() - interval '56 days'
    left join "group" g on g.id = a.group_id and g.school_id = s.id
    left join group_member gm on gm.group_id = g.id and gm.joined_at <= a.due_at
    left join submission sub on sub.assignment_id = a.id and sub.student_id = gm.student_id
    group by s.id, s.share_benchmarks
  `);
  return Array.from(rows).map((r) => ({ schoolId: r.school_id, shares: r.shares, n: r.expected, value: r.expected ? (r.submitted / r.expected) * 100 : null }));
}

async function turnaround(viewer: string): Promise<SchoolMetric[]> {
  const rows = await db.execute<{ school_id: string; shares: boolean; n: number; median_h: number | null }>(sql`
    select s.id as school_id, s.share_benchmarks as shares,
           count(x.hours)::int as n,
           percentile_cont(0.5) within group (order by x.hours)::float8 as median_h
    from ${schools(viewer)} s
    left join (
      select f.school_id, extract(epoch from (f.published_at - sub.submitted_at)) / 3600 as hours
      from feedback f
      join submission sub on sub.id = f.submission_id
      where f.status = 'published' and f.published_at is not null
        and f.published_at >= now() - interval '30 days'
        and f.published_at >= sub.submitted_at
    ) x on x.school_id = s.id
    group by s.id, s.share_benchmarks
  `);
  return Array.from(rows).map((r) => ({ schoolId: r.school_id, shares: r.shares, n: r.n, value: r.median_h == null ? null : Number(r.median_h) }));
}

/** Доля учеников, у которых последний балл выше первого (за 180 дней, в своей серии). */
async function improving(viewer: string): Promise<SchoolMetric[]> {
  const rows = await db.execute<{ school_id: string; shares: boolean; student_id: string | null; series: string | null; at: string | null; score: number | null }>(sql`
    with sch as ${schools(viewer)},
    pts as (
      select f.school_id, sub.student_id, 'feedback:' || a.kind as series, f.published_at as at, (f.body->>'overall')::float8 as score
      from feedback f
      join submission sub on sub.id = f.submission_id
      join assignment a on a.id = sub.assignment_id
      where f.status = 'published' and f.published_at >= now() - interval '180 days'
        and jsonb_typeof(f.body->'overall') = 'number'
      union all
      select ta.school_id, ta.user_id, 'mock:' || t.exam,
             coalesce(ta.submitted_at, ta.started_at),
             coalesce((ta.scores->>'overall')::float8, (ta.scores->>'total')::float8)
      from test_attempt ta
      join test t on t.id = ta.test_id
      where ta.school_id is not null and ta.status <> 'in_progress'
        and coalesce(ta.submitted_at, ta.started_at) >= now() - interval '180 days'
        and (jsonb_typeof(ta.scores->'overall') = 'number' or jsonb_typeof(ta.scores->'total') = 'number')
    )
    select sch.id as school_id, sch.share_benchmarks as shares, p.student_id, p.series, p.at, p.score
    from sch
    left join pts p on p.school_id = sch.id
      and exists (select 1 from membership m where m.school_id = sch.id and m.user_id = p.student_id and m.role = 'student')
  `);
  const bySchool = new Map<string, { shares: boolean; students: Map<string, Map<string, { at: number; score: number }[]>> }>();
  for (const r of Array.from(rows)) {
    const s = bySchool.get(r.school_id) ?? { shares: r.shares, students: new Map() };
    bySchool.set(r.school_id, s);
    if (!r.student_id || !r.series || r.score == null || !r.at) continue;
    const st = s.students.get(r.student_id) ?? new Map();
    s.students.set(r.student_id, st);
    const list = st.get(r.series) ?? [];
    list.push({ at: new Date(r.at).getTime(), score: Number(r.score) });
    st.set(r.series, list);
  }
  return [...bySchool.entries()].map(([schoolId, s]) => {
    let eligible = 0;
    let up = 0;
    for (const series of s.students.values()) {
      const v = isImproving([...series.values()]);
      if (v == null) continue;
      eligible++;
      if (v) up++;
    }
    return { schoolId, shares: s.shares, n: eligible, value: eligible ? (up / eligible) * 100 : null };
  });
}

export async function schoolBenchmarks(viewerSchoolId: string) {
  const [attendance, homework, turn, impr] = await Promise.all([
    attendanceRates(viewerSchoolId),
    homeworkRates(viewerSchoolId),
    turnaround(viewerSchoolId),
    improving(viewerSchoolId),
  ]);
  const byMetric: Record<MetricKey, SchoolMetric[]> = { attendance, homework, turnaround: turn, improving: impr };
  return benchmarkTable(viewerSchoolId, byMetric);
}
