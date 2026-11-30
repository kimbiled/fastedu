import Link from "next/link";
import { Badge, EmptyState, PageHeader, Table } from "@/components/app/ui";
import { accessContext, accessFor, availableTests, myAttempts, staffAttempts, type MockCtx } from "../access";
import { EXAM_LABEL, examNote, sectionMinutes, sectionsOf, sectionTitle } from "../content";
import { fmtDate, scoreLine, sectionsLabel, STATUS_LABEL } from "./format";

const link = "text-chalk underline decoration-blue decoration-1 underline-offset-4 hover:decoration-2";

export async function Catalog({ ctx }: { ctx: MockCtx }) {
  const [tests, mine, students, ac] = await Promise.all([availableTests(ctx), myAttempts(ctx), staffAttempts(ctx), accessContext(ctx)]);

  return (
    <div className="space-y-12">
      <PageHeader
        title="Пробные экзамены"
        lede="Компьютерный формат: таймер, навигация по вопросам, автосохранение. После сдачи — ваши ответы, правильные ответы, объяснения и видеоразборы школы по каждому заданию."
      />

      <section aria-labelledby="mock-catalog">
        <h2 id="mock-catalog" className="font-[family-name:var(--font-display)] text-h3 font-bold">
          Каталог
        </h2>
        {tests.length ? (
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {tests.map((t) => {
              const secs = sectionsOf(t.content);
              const minutes = secs.reduce((s, x) => s + sectionMinutes(t.content, x), 0);
              const access = accessFor(t, ac);
              return (
                <li key={t.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link href={`${ctx.base}/${t.id}`} className="font-[family-name:var(--font-display)] text-h4 font-bold hover:underline">
                        {t.title}
                      </Link>
                      {t.isDemo && !/демо/i.test(t.title) ? <Badge>Демо</Badge> : null}
                      {t.schoolId ? <Badge tone="blue">Тест школы</Badge> : null}
                      {!access.free ? (
                        access.credits > 0 ? (
                          <Badge tone="blue">{`Пробников: ${access.credits}`}</Badge>
                        ) : (
                          <Badge>Нужен пробник</Badge>
                        )
                      ) : null}
                    </div>
                    {!access.free && access.credits <= 0 ? (
                      <p className="mt-1.5 text-small" data-testid="catalog-shop">
                        Открывается после покупки.{" "}
                        <a href={access.shopUrl} className="underline decoration-blue underline-offset-4">
                          {ctx.kind === "school" ? "Магазин школы" : "Магазин школы FAST EDUCATION"}
                        </a>
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-small text-muted">
                      Пробный экзамен {EXAM_LABEL[t.content.exam]} · {secs.map((x) => sectionTitle(t.content, x)).join(", ")} ·{" "}
                      <span className="tnum">≈ {minutes} мин</span>
                    </p>
                  </div>
                  <Link
                    href={`${ctx.base}/${t.id}`}
                    data-tour="catalog-open"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center border border-rule-strong px-5 text-small font-medium hover:border-chalk"
                  >
                    Открыть
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState title="Тестов пока нет">Школа добавит пробные экзамены в ближайшее время.</EmptyState>
          </div>
        )}
      </section>

      <section aria-labelledby="mock-mine">
        <h2 id="mock-mine" className="font-[family-name:var(--font-display)] text-h3 font-bold">
          Мои попытки
        </h2>
        <div className="mt-4">
          {mine.length ? (
            <Table head={["Тест", "Разделы", "Статус", "Баллы", "Начата", ""]}>
              {mine.map((a) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td className="text-muted">{sectionsLabel(a.sections)}</td>
                  <td>{STATUS_LABEL[a.status] ?? a.status}</td>
                  <td className="tnum">{scoreLine(a.exam, a.scores)}</td>
                  <td className="tnum whitespace-nowrap text-muted">{fmtDate(a.startedAt)}</td>
                  <td className="whitespace-nowrap">
                    <Link href={`${ctx.base}/attempts/${a.id}`} className={link}>
                      {a.status === "in_progress" ? "Продолжить" : "Результаты"}
                    </Link>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <p className="text-small text-muted">Попыток пока нет. Выберите тест в каталоге выше.</p>
          )}
        </div>
      </section>

      {ctx.kind === "school" && ctx.staff ? (
        <section aria-labelledby="mock-students">
          <h2 id="mock-students" className="font-[family-name:var(--font-display)] text-h3 font-bold">
            Попытки учеников
          </h2>
          <p className="mt-1 text-small text-muted">
            {ctx.role === "teacher" ? "Ученики ваших групп." : "Все ученики школы."} Оценки Writing и Speaking ученик видит после публикации.
          </p>
          <div className="mt-4">
            {students.length ? (
              <Table head={["Ученик", "Тест", "Разделы", "Статус", "Баллы", "Начата", ""]}>
                {students.map((a) => (
                  <tr key={a.id}>
                    <td>{a.student}</td>
                    <td>{a.title}</td>
                    <td className="text-muted">{sectionsLabel(a.sections)}</td>
                    <td>{STATUS_LABEL[a.status] ?? a.status}</td>
                    <td className="tnum">{scoreLine(a.exam, a.scores)}</td>
                    <td className="tnum whitespace-nowrap text-muted">{fmtDate(a.startedAt)}</td>
                    <td>
                      <Link href={`${ctx.base}/attempts/${a.id}`} className={link}>
                        Открыть
                      </Link>
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p className="text-small text-muted">Ученики ещё не проходили тесты.</p>
            )}
          </div>
        </section>
      ) : null}

      <footer className="border-t border-rule pt-6">
        <p className="max-w-3xl text-micro text-muted">{examNote(tests.map((t) => t.content.exam))}</p>
      </footer>
    </div>
  );
}
