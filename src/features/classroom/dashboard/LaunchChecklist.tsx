import Link from "next/link";
import { cx } from "@/components/app/ui";
import { launchStatus } from "./queries";

/**
 * «Запуск школы» — пока школа не прошла первый круг: группа → преподаватель →
 * ученики → первое задание → первая опубликованная проверка.
 * Шаги отмечаются сами по данным; у каждого — ссылка туда, где это делается.
 * Когда все пять готовы, чек-лист исчезает.
 */
export async function LaunchChecklist({ schoolId }: { schoolId: string }) {
  const s = await launchStatus(schoolId);
  const steps = [
    {
      done: s.groups > 0,
      title: "Создать группу",
      text: "Название, программа, расписание и ссылка на урок.",
      href: "/groups",
      cta: "Создать группу",
    },
    {
      done: s.teachers > 0 || s.teacher_invites > 0,
      title: "Пригласить преподавателя",
      text: s.teachers > 0 ? "Преподаватель в школе." : s.teacher_invites > 0 ? "Ссылка создана — ждём, пока преподаватель войдёт." : "Ссылка-приглашение с ролью «Преподаватель».",
      href: "/people",
      cta: "Пригласить",
    },
    {
      done: s.students > 0 || s.student_invites > 0,
      title: "Пригласить учеников",
      text: s.students > 0 ? `Учеников в школе: ${s.students}.` : s.student_invites > 0 ? "Ссылка создана — ждём учеников." : "Ссылка сразу добавит ученика в группу.",
      href: "/people",
      cta: "Пригласить",
    },
    {
      done: s.assignments > 0,
      title: "Дать первое задание",
      text: "Эссе, Speaking, файл или пробный тест — в группе, во вкладке заданий.",
      href: s.first_group ? `/groups/${s.first_group}?tab=assignments&new=1` : "/groups",
      cta: "Открыть группу",
    },
    {
      done: s.published > 0,
      title: "Опубликовать первую проверку",
      text: "AI пишет черновик оценки, преподаватель правит и публикует — тогда её видят ученик и родитель.",
      href: "/review",
      cta: "Проверка работ",
    },
  ];
  const done = steps.filter((x) => x.done).length;
  if (done === steps.length) return null;
  const next = steps.findIndex((x) => !x.done);

  return (
    <section className="border border-rule bg-ink-2" aria-labelledby="launch-title">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-5 py-4">
        <div>
          <h2 id="launch-title" className="font-[family-name:var(--font-display)] text-h4 font-bold">
            Запуск школы
          </h2>
          <p className="mt-1 text-small text-muted">Пять шагов до первой проверенной работы. Отмечаются сами.</p>
        </div>
        <p className="tnum text-small" aria-label={`Готово ${done} из ${steps.length}`}>
          {done} из {steps.length}
        </p>
      </header>
      <div className="h-1 bg-rule" aria-hidden>
        <div className="h-full bg-blue" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="divide-y divide-rule">
        {steps.map((st, i) => (
          <li key={st.title} className={cx("grid gap-3 px-5 py-4 sm:grid-cols-[2rem_1fr_auto] sm:items-center", i === next && "bg-ink")}>
            <span
              aria-hidden
              className={cx(
                "tnum flex size-7 items-center justify-center text-micro font-bold",
                st.done ? "bg-blue text-chalk" : "border border-rule-strong text-muted",
              )}
            >
              {st.done ? "✓" : i + 1}
            </span>
            <div className="min-w-0">
              <p className={cx("text-small font-medium", st.done && "text-muted line-through decoration-rule-strong")}>
                {st.title}
                <span className="sr-only">{st.done ? " — готово" : " — не сделано"}</span>
              </p>
              <p className="text-micro text-muted">{st.text}</p>
            </div>
            {!st.done ? (
              <Link
                href={st.href}
                className={cx(
                  "inline-flex min-h-9 items-center justify-center px-3 text-small font-medium",
                  i === next ? "bg-blue text-chalk hover:bg-blue-deep" : "border border-rule-strong hover:border-chalk",
                )}
              >
                {st.cta}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
