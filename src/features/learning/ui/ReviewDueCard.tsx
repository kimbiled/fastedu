import { ButtonLink } from "@/components/app/ui";
import { dueCount } from "../queries";

const fmtDay = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Almaty" });

/** Карточка дашборда «Мои ошибки»: сколько вопросов пора повторить. */
export async function ReviewDueCard({ userId, schoolId, href }: { userId: string; schoolId: string | null; href: string }) {
  const c = await dueCount(userId, schoolId);
  return (
    <section className="flex flex-col border border-rule bg-ink-2 p-4 sm:p-5" data-testid="review-due">
      <h2 className="u-label text-muted">Мои ошибки</h2>
      <p className="tnum mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">{c.due}</p>
      <p className="mt-2 text-micro text-muted">
        {c.due
          ? `${c.due === 1 ? "вопрос пора" : "вопросов пора"} повторить${c.active > c.due ? ` · всего в работе ${c.active}` : ""}`
          : c.active
            ? `на сегодня всё${c.next ? ` · следующее ${fmtDay.format(c.next)}` : ""}`
            : c.mastered
              ? `освоено вопросов: ${c.mastered}`
              : "Ошибки из пробников появятся здесь"}
      </p>
      <div className="mt-auto pt-4">
        <ButtonLink href={href} tone={c.due ? "primary" : "secondary"} className="min-h-9 px-3">
          {c.due ? "Повторить" : "Открыть"}
        </ButtonLink>
      </div>
    </section>
  );
}
