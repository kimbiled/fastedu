import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Notice, PageHeader, Table } from "@/components/app/ui";
import { db } from "@/lib/db";
import { testAttempt } from "@/lib/db/schema";
import { accessContext, accessFor, getTestFor, validAssignment, type MockCtx, type TestAccess } from "../access";
import { startAttemptAction } from "../actions";
import { EXAM_LABEL, examNote, isSat, isSectioned, sectionMinutes, sectionsOf, sectionTitle } from "../content";
import { fmtDate, questionCount, sectionsLabel } from "./format";
import { StartButton } from "./StartButton";

const RULES_IELTS = [
  "Разделы идут в экзаменационном порядке: Listening → Reading → Writing → Speaking. Вернуться в закрытый раздел нельзя.",
  "Аудио Listening звучит один раз, без перемотки.",
  "Время считает сервер. Если закрыть вкладку, таймер продолжит идти; по истечении времени раздел закроется сам.",
  "Ответы сохраняются автоматически. После обновления страницы вы вернётесь туда же.",
  "Для Speaking нужен микрофон. Writing и Speaking проверяются после сдачи.",
];
const RULES_SAT = [
  "Две секции: Reading and Writing, затем Math. В каждой — два модуля.",
  "Второй модуль подбирается по результату первого: сложный или лёгкий. От этого зависит потолок балла.",
  "Внутри модуля можно возвращаться к вопросам и отмечать их для проверки. Закрытый модуль не открывается.",
  "Время считает сервер. Ответы сохраняются автоматически.",
  "В Math часть ответов вводится числом: целым, десятичной дробью или обыкновенной (3/4).",
];

const RULES_NUET = [
  "Два предмета: Mathematics и Critical Thinking and Problem Solving. У каждого свой таймер; закрытый предмет не открывается.",
  "Все задания — с выбором одного ответа из пяти (A–E). К заданию может быть текст, таблица или схема — они слева.",
  "Внутри предмета можно возвращаться к заданиям и отмечать их для проверки. Маркером можно выделять текст.",
  "Время считает сервер. Ответы сохраняются автоматически.",
  "Результат — сырые баллы и процент. Официальная шкала NUET 0–120 стандартизирована и не публикуется, поэтому мы её не имитируем.",
];
const RULES_ENT = [
  "Задания идут блоками, как в ЕНТ: с одним ответом, по тексту, на соответствие и с одним или несколькими ответами.",
  "Задание «один или несколько ответов»: сколько вариантов верны — не сообщается. За лишний или пропущенный вариант снимается балл.",
  "Можно возвращаться к любому заданию и отмечать задания для проверки. Текст можно выделять маркером.",
  "Время считает сервер. Ответы сохраняются автоматически.",
];

export async function TestIntro({ ctx, testId, assignmentId }: { ctx: MockCtx; testId: string; assignmentId?: string }) {
  const t = await getTestFor(ctx, testId);
  const asg = await validAssignment(ctx, assignmentId, t.id);
  const access = accessFor(t, await accessContext(ctx));
  const locked = !access.free && access.credits <= 0;
  const secs = sectionsOf(t.content);
  const total = secs.reduce((s, x) => s + sectionMinutes(t.content, x), 0);
  const open = await db
    .select({ id: testAttempt.id, sections: testAttempt.sections, startedAt: testAttempt.startedAt })
    .from(testAttempt)
    .where(
      and(
        eq(testAttempt.testId, t.id),
        eq(testAttempt.userId, ctx.userId),
        eq(testAttempt.status, "in_progress"),
        ctx.schoolId ? eq(testAttempt.schoolId, ctx.schoolId) : isNull(testAttempt.schoolId),
      ),
    )
    .orderBy(desc(testAttempt.startedAt))
    .limit(5);

  const hidden = (scope: string) => (
    <>
      <input type="hidden" name="testId" value={t.id} />
      <input type="hidden" name="scope" value={scope} />
      {ctx.kind === "school" ? <input type="hidden" name="slug" value={ctx.slug} /> : null}
      {asg ? <input type="hidden" name="assignment" value={asg.id} /> : null}
    </>
  );

  return (
    <div className="space-y-10">
      <div>
        <Link href={ctx.base} className="text-small text-muted hover:text-chalk">
          ← Все пробные экзамены
        </Link>
      </div>
      <PageHeader title={t.title} lede={`Пробный экзамен ${EXAM_LABEL[t.content.exam]}. Полный тест — около ${total} минут.`} />

      {asg ? <Notice tone="success">Домашнее задание «{asg.title}». После сдачи результат увидит преподаватель.</Notice> : null}
      {t.isDemo ? (
        <Notice>
          {t.content.exam === "nuet"
            ? "Демо-версия: короткий тест, чтобы познакомиться с форматом. Заданий меньше, чем на экзамене; результат — сырые баллы и процент, оценочно."
            : "Демо-версия: короткий тест, чтобы познакомиться с форматом. Баллы пересчитываются пропорционально и носят оценочный характер."}
        </Notice>
      ) : null}

      {!access.free ? <CreditNotice ctx={ctx} access={access} /> : null}

      {open.length ? (
        <section className="space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-h4 font-bold">Незавершённые попытки</h2>
          <ul className="divide-y divide-rule border-y border-rule">
            {open.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 py-3 text-small">
                <span>
                  {sectionsLabel(a.sections)} · <span className="tnum text-muted">{fmtDate(a.startedAt)}</span>
                </span>
                <Link href={`${ctx.base}/attempts/${a.id}`} className="underline decoration-blue underline-offset-4">
                  Продолжить
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-h3 font-bold">Разделы</h2>
        <Table head={["Раздел", "Время", "Состав", ""]}>
          {secs.map((s) => (
            <tr key={s}>
              <td className="font-medium">{sectionTitle(t.content, s)}</td>
              <td className="tnum">{sectionMinutes(t.content, s)} мин</td>
              <td className="text-muted">{questionCount(t.content, s)}</td>
              <td className="text-right">
                {secs.length > 1 && !locked ? (
                  <form action={startAttemptAction} data-tour="section-only">
                    {hidden(s)}
                    <StartButton>Только {sectionTitle(t.content, s)}</StartButton>
                  </form>
                ) : null}
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-h3 font-bold">Правила</h2>
        <ul className="max-w-3xl space-y-3 text-body">
          {(isSectioned(t.content)
            ? t.content.exam === "nuet"
              ? RULES_NUET
              : RULES_ENT
            : isSat(t.content)
              ? RULES_SAT
              : RULES_IELTS
          ).map((r) => (
            <li key={r} className="flex gap-3">
              <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-blue" />
              {r}
            </li>
          ))}
        </ul>
        {locked ? null : (
          <form action={startAttemptAction} className="pt-4">
            {hidden("full")}
            <StartButton primary>Начать полный экзамен</StartButton>
          </form>
        )}
      </section>

      <footer className="border-t border-rule pt-6">
        <p className="max-w-3xl text-micro text-muted">{examNote([t.content.exam])}</p>
      </footer>
    </div>
  );
}

/** Платный тест вне плана школы: сколько пробников есть или где купить. */
function CreditNotice({ ctx, access }: { ctx: MockCtx; access: Extract<TestAccess, { free: false }> }) {
  const shop =
    ctx.kind === "school" ? (
      <Link href={access.shopUrl} className="font-medium underline decoration-blue underline-offset-4" data-testid="shop-link">
        Купить пробник в магазине школы
      </Link>
    ) : (
      <a href={access.shopUrl} className="font-medium underline decoration-blue underline-offset-4" data-testid="shop-link">
        Магазин школы FAST EDUCATION
      </a>
    );
  if (access.credits > 0)
    return (
      <Notice tone="success">
        <span data-testid="credit-notice">
          Платный тест. Доступно пробников: <span className="tnum">{access.credits}</span>. При старте новой попытки списывается один — и за
          полный экзамен, и за один раздел. Начатую попытку можно продолжить без списания.
        </span>
      </Notice>
    );
  return (
    <Notice tone="error">
      <span data-testid="credit-notice">
        Этот тест открывается после покупки пробника. {shop}
        {ctx.kind === "root" ? ". Купленный там пробник открывается в кабинете школы." : "."}
        {" "}Демо-тесты бесплатны.
      </span>
    </Notice>
  );
}
