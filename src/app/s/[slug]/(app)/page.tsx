import { PageHeader } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { AdminDashboard, greeting, ParentDashboard, StudentDashboard, TeacherDashboard } from "@/features/classroom/components/Dashboards";

const LEDE = {
  owner: "Что незакончено, ходят ли ученики, успевает ли проверка и кого школа может потерять.",
  admin: "Что незакончено, ходят ли ученики, успевает ли проверка и кого школа может потерять.",
  teacher: "Уроки сегодня и на неделе, работы на проверку и что разобрать с группой.",
  student: "С чего продолжить, что сдать и как меняются ваши баллы.",
  parent: "Ходит ли ребёнок на уроки, делает ли домашку и что говорит преподаватель.",
} as const;

export default async function SchoolHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug);
  return (
    <div className="space-y-8">
      <PageHeader title={greeting(ctx.user.name)} lede={LEDE[ctx.role]} />
      {ctx.role === "owner" || ctx.role === "admin" ? <AdminDashboard ctx={ctx} /> : null}
      {ctx.role === "teacher" ? <TeacherDashboard ctx={ctx} /> : null}
      {ctx.role === "student" ? <StudentDashboard ctx={ctx} /> : null}
      {ctx.role === "parent" ? <ParentDashboard ctx={ctx} /> : null}
    </div>
  );
}
