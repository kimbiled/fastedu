"use client";

import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { saveStateAction } from "@/lib/user-state-actions";
import { normPath, pruneSteps, stepPresent, Tour } from "./Tour";
import { cabinetTour, catalogTour, PLAYER_TOUR, type Role, type TourDef, type TourStep } from "./steps";

/** Событие, которым любой пункт меню может открыть тур текущей страницы (см. TourMenuItem). */
export const TOUR_EVENT = "fastedu:tour";

const lsKey = (uid: string, key: string) => `fastedu:${uid}:${key}`;

function lsDone(uid: string, key: string) {
  try {
    return window.localStorage.getItem(lsKey(uid, key)) === "done";
  } catch {
    return false;
  }
}

function lsMark(uid: string, key: string) {
  try {
    window.localStorage.setItem(lsKey(uid, key), "done");
  } catch {
    /* приватный режим — хватит отметки на сервере */
  }
}

type Active = { tour: TourDef; steps: TourStep[]; auto: boolean };

export function TourClient({
  surface,
  role,
  uid,
  done: serverDone,
}: {
  surface: "cabinet" | "mock";
  role?: Role;
  uid: string;
  done: Record<string, boolean>;
}) {
  const path = normPath(usePathname());
  const base = surface === "mock" ? "/mock" : "/tests";
  const [active, setActive] = useState<Active | null>(null);
  const [done, setDone] = useState(serverDone);
  const autoTried = useRef(new Set<string>());
  const helpBtn = useRef<HTMLButtonElement>(null);

  const isPlayer = path.startsWith(`${base}/attempts/`);
  const isCatalog = path === base || (path.startsWith(`${base}/`) && !isPlayer);
  const roleTour = surface === "cabinet" && role ? cabinetTour(role) : null;

  /** Тур этой страницы: экран экзамена → каталог → кабинет роли. */
  const tourForPath = (): TourDef | null => {
    if (isPlayer) return PLAYER_TOUR;
    if (isCatalog) return catalogTour(base);
    return roleTour;
  };

  const isDone = (key: string) => Boolean(done[key]) || lsDone(uid, key);

  // Отметка есть только в localStorage (сохранение не дошло) — досылаем на сервер.
  useEffect(() => {
    for (const t of [roleTour, catalogTour(base), PLAYER_TOUR]) {
      if (t && !serverDone[t.key] && lsDone(uid, t.key)) {
        void saveStateAction(t.key, { done: true, at: new Date().toISOString() });
      }
    }
    // Один раз при монтировании.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = (tour: TourDef, auto: boolean) => {
    const steps = pruneSteps(tour, path);
    if (!steps.length) return false;
    setActive({ tour, steps, auto });
    return true;
  };

  /** Какой тур запускать сам на этой странице и когда страница к нему готова. */
  const autoPlan = useEffectEvent((): { tour: TourDef; ready: () => boolean; patient: boolean } | null => {
    let tour: TourDef | null = null;
    let ready = () => true;
    if (surface === "cabinet" && path === "/") tour = roleTour;
    else if (path === base) tour = catalogTour(base);
    else if (isPlayer) {
      tour = PLAYER_TOUR;
      // Только когда раздел уже идёт (есть кнопка «Завершить раздел»), не на экране правил.
      ready = () => stepPresent({ target: "finish", title: "", body: "" });
    }
    if (!tour || isDone(tour.key)) return null;
    // Экран экзамена ждём сколько угодно (человек читает правила), остальное — до ~5 с.
    return { tour, ready, patient: isPlayer };
  });
  const autoStart = useEffectEvent((tour: TourDef) => start(tour, true));

  // Автозапуск при первом визите: главная кабинета, каталог пробников, первый старт раздела.
  useEffect(() => {
    if (active) return;
    const plan = autoPlan();
    if (!plan) return;
    const id = `${plan.tour.key}@${path}`;
    if (autoTried.current.has(id)) return;

    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      tries += 1;
      // Ждём, пока страница дорисуется (стриминг) и цели шагов окажутся на экране.
      if (document.readyState === "complete" && plan.ready() && pruneSteps(plan.tour, path).some(stepPresent)) {
        autoTried.current.add(id);
        autoStart(plan.tour);
        return;
      }
      if (!plan.patient && tries > 12) {
        autoTried.current.add(id);
        return;
      }
      timer = setTimeout(attempt, 400);
    };
    timer = setTimeout(attempt, 500);
    return () => clearTimeout(timer);
  }, [active, path, done]);

  const finish = (how: "done" | "skip", shownAny: boolean) => {
    const key = active?.tour.key;
    setActive(null);
    // Ни один шаг так и не показался (целей нет на экране) — тур не считается пройденным.
    if (!key || !shownAny) return;
    lsMark(uid, key);
    setDone((d) => ({ ...d, [key]: true }));
    void saveStateAction(key, { done: true, how, at: new Date().toISOString() });
  };

  /** «?» и пункт меню: тур этой страницы; если на ней нечего показать — общий тур поверхности. */
  const open = () => {
    if (active) return;
    const own = tourForPath();
    if (own && start(own, false)) return;
    const fallback = roleTour ?? catalogTour(base);
    if (fallback.key !== own?.key) start(fallback, false);
  };

  const onOpenEvent = useEffectEvent(() => open());
  useEffect(() => {
    const onOpen = () => onOpenEvent();
    window.addEventListener(TOUR_EVENT, onOpen);
    return () => window.removeEventListener(TOUR_EVENT, onOpen);
  }, []);

  return (
    <>
      {/* На экране экзамена кнопку не показываем: она перекрыла бы навигатор вопросов. */}
      {!isPlayer ? (
        <button
          ref={helpBtn}
          type="button"
          onClick={open}
          aria-label="Как здесь всё устроено: пройти тур"
          title="Пройти тур"
          aria-haspopup="dialog"
          className={[
            "fixed z-[55] flex size-11 items-center justify-center border border-rule-strong bg-ink-2 font-[family-name:var(--font-display)] text-h4 font-bold text-chalk transition-colors duration-150 hover:border-chalk hover:bg-surface-2",
            surface === "cabinet"
              ? "right-4 bottom-[calc(56px+env(safe-area-inset-bottom)+12px)] lg:right-6 lg:bottom-6"
              : "right-4 bottom-4 sm:right-6 sm:bottom-6",
            active ? "invisible" : "",
          ].join(" ")}
        >
          ?
        </button>
      ) : null}
      {active ? <Tour key={active.tour.key} tour={active.tour} steps={active.steps} onClose={finish} /> : null}
    </>
  );
}
