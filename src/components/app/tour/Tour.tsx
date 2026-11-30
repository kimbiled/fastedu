"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { TourDef, TourStep } from "./steps";

/**
 * Движок тура: экран затемнён, «свет» — вырез вокруг одного элемента,
 * рядом панель-подсказка. Без библиотек.
 *
 * - Вырез: прозрачный прямоугольник с box-shadow 0 0 0 9999px (затемнение) и лаймовой рамкой.
 * - Клики: прозрачные блокеры вокруг выреза и над ним (элемент не нажимается),
 *   кроме шагов follow — там клик по элементу и есть следующий шаг.
 * - Панель: role=dialog, aria-modal, заголовок и текст связаны aria-labelledby/-describedby,
 *   фокус удерживается внутри, Esc закрывает, ←/→ листают. Фокус возвращается на место.
 * - Телефон (< 640px): панель — нижний лист на всю ширину (верхний, если элемент внизу —
 *   например, вкладка нижней панели).
 * - prefers-reduced-motion: вырез не «перелетает», а появляется сразу.
 */

const DIM = "rgb(10 12 17 / 0.72)";
const PAD = 6;
const GAP = 12;
const EDGE = 16;
const PANEL_W = 368;
const MOBILE = 640;

type Box = { top: number; left: number; width: number; height: number };

/** «/s/<slug>/groups» (прямой доступ) и «/groups» (поддомен) — одна страница. */
export const normPath = (p: string | null) => (p ?? "/").replace(/^\/s\/[^/]+/, "") || "/";

const targetsOf = (s: TourStep) => (Array.isArray(s.target) ? s.target : [s.target]);

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
}

/** Первый видимый элемент по списку имён; fallback-имена — только если разрешено. */
function findTarget(step: TourStep, allowFallback: boolean): HTMLElement | null {
  const names = targetsOf(step);
  for (let i = 0; i < names.length; i++) {
    if (i > 0 && !allowFallback) break;
    const els = document.querySelectorAll<HTMLElement>(`[data-tour~="${CSS.escape(names[i])}"]`);
    for (const el of els) {
      if (!visible(el)) continue;
      // Метка может стоять на элементе внутри панели — подсвечиваем саму панель.
      const area = step.closest ? el.closest<HTMLElement>(step.closest) : null;
      return area ?? el;
    }
  }
  return null;
}

/** Есть ли цель шага на текущем экране прямо сейчас (для отбора шагов при старте). */
export function stepPresent(step: TourStep) {
  return findTarget(step, true) !== null;
}

/**
 * Шаги, которые точно можно показать или которые окажутся на другой странице.
 * Шаг «на этой странице» без элемента выбрасывается сразу — счётчик «2 из 5» честный.
 */
export function pruneSteps(tour: TourDef, path: string): TourStep[] {
  let page: string | null = path;
  const out: TourStep[] = [];
  for (const s of tour.steps) {
    if (s.path) page = s.path;
    const here = page === path;
    if (!here || stepPresent(s)) out.push(s);
    if (s.follow) page = null; // после перехода по ссылке страница неизвестна
  }
  return out;
}

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Вырез с полями, прижатый к краям экрана: лаймовая рамка всегда видна целиком. */
function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  const inset = 2;
  const top = Math.max(r.top - PAD, inset);
  const left = Math.max(r.left - PAD, inset);
  const bottom = Math.min(r.bottom + PAD, window.innerHeight - inset);
  const right = Math.min(r.right + PAD, window.innerWidth - inset);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

type Placement =
  | { mode: "sheet"; edge: "top" | "bottom" }
  | { mode: "float"; top: number; left: number; width: number };

function place(hole: Box | null, panelH: number): Placement {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw < MOBILE) {
    const lowTarget = hole ? hole.top + hole.height / 2 > vh * 0.55 : false;
    return { mode: "sheet", edge: lowTarget ? "top" : "bottom" };
  }
  const width = Math.min(PANEL_W, vw - EDGE * 2);
  if (!hole) return { mode: "float", top: Math.max(EDGE, (vh - panelH) / 2), left: (vw - width) / 2, width };
  const clampX = (x: number) => Math.min(Math.max(x, EDGE), vw - width - EDGE);
  const clampY = (y: number) => Math.min(Math.max(y, EDGE), vh - panelH - EDGE);
  const below = hole.top + hole.height + GAP;
  if (below + panelH <= vh - EDGE) return { mode: "float", top: below, left: clampX(hole.left), width };
  const above = hole.top - GAP - panelH;
  if (above >= EDGE) return { mode: "float", top: above, left: clampX(hole.left), width };
  const right = hole.left + hole.width + GAP;
  if (right + width <= vw - EDGE) return { mode: "float", top: clampY(hole.top), left: right, width };
  const left = hole.left - GAP - width;
  if (left >= EDGE) return { mode: "float", top: clampY(hole.top), left, width };
  // Элемент больше экрана — панель в правом нижнем углу поверх него.
  return { mode: "float", top: vh - panelH - EDGE, left: vw - width - EDGE, width };
}

export function Tour({
  tour,
  steps,
  onClose,
}: {
  tour: TourDef;
  /** Отобранные шаги (pruneSteps). */
  steps: TourStep[];
  /** shownAny — был ли показан хоть один шаг (иначе тур не отмечается пройденным). */
  onClose: (how: "done" | "skip", shownAny: boolean) => void;
}) {
  const router = useRouter();
  const pathname = normPath(usePathname());
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const [i, setI] = useState(0);
  const dir = useRef<1 | -1>(1);
  const lastShown = useRef(0);
  const expectNavFrom = useRef<string | null>(null);
  // Найденный элемент привязан к номеру шага: при смене шага старый сразу не считается.
  const [found, setFound] = useState<{ i: number; el: HTMLElement } | null>(null);
  const [hole, setHole] = useState<Box | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const restoreTo = useRef<Element | null>(null);
  const titleId = useId();
  const bodyId = useId();
  const [reduce] = useState(reducedMotion);

  const step = steps[i];
  const el = found && found.i === i ? found.el : null;
  const total = steps.length;
  const last = i === total - 1;

  const everShown = useRef(false);
  const close = useCallback((how: "done" | "skip") => onClose(how, everShown.current), [onClose]);

  const iRef = useRef(0);
  useEffect(() => {
    iRef.current = i;
  }, [i]);

  const go = useCallback(
    (d: 1 | -1) => {
      dir.current = d;
      const n = iRef.current + d;
      if (n >= total) return close("done");
      const to = n < 0 ? lastShown.current : n; // назад некуда — остаёмся на последнем показанном
      iRef.current = to;
      setI(to);
    },
    [total, close],
  );

  // Фокус: запомнить, откуда пришли, и вернуть при закрытии.
  useEffect(() => {
    restoreTo.current = document.activeElement;
    return () => {
      const back = restoreTo.current as HTMLElement | null;
      if (back && back.isConnected && typeof back.focus === "function") back.focus({ preventScroll: true });
    };
  }, []);

  // Поиск цели текущего шага: переход на страницу шага, ожидание элемента, пропуск, если нет.
  useEffect(() => {
    if (!step) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const wantPath = step.path;
    if (wantPath && pathRef.current !== wantPath) router.push(wantPath);
    const navigating = Boolean(wantPath && pathRef.current !== wantPath) || expectNavFrom.current !== null;
    const started = performance.now();
    let arrivedAt: number | null = navigating ? null : started;
    const limit = navigating ? 6000 : 700;

    const poll = () => {
      if (cancelled) return;
      const now = performance.now();
      if (arrivedAt === null) {
        const arrived = wantPath
          ? pathRef.current === wantPath
          : expectNavFrom.current !== null && pathRef.current !== expectNavFrom.current;
        if (arrived) arrivedAt = now;
      }
      if (arrivedAt !== null) {
        // Запасная цель (пункт меню) — только если основная не появилась за ~1 с.
        const target = findTarget(step, now - arrivedAt > 1000 || !navigating);
        if (target) {
          expectNavFrom.current = null;
          lastShown.current = i;
          everShown.current = true;
          const r = target.getBoundingClientRect();
          const vh = window.innerHeight;
          const topSafe = 72;
          const bottomSafe = window.innerWidth < 1024 ? 96 : 24;
          if (r.top < topSafe || r.bottom > vh - bottomSafe) {
            target.scrollIntoView({ block: r.height > vh * 0.6 ? "start" : "center", behavior: reduce ? "auto" : "smooth" });
          }
          setFound({ i, el: target });
          return;
        }
      }
      if (now - started > limit) {
        expectNavFrom.current = null;
        go(dir.current); // цели нет — шаг пропускается
        return;
      }
      timer = setTimeout(poll, 100);
    };
    timer = setTimeout(poll, 0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // pathname не в зависимостях: путь читается из ref, шаг не перезапускается на каждом переходе.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, step]);

  // Позиция выреза и панели: пересчёт при прокрутке (любого контейнера), ресайзе и изменении элемента.
  const measure = useCallback(() => {
    if (el && !el.isConnected && step) {
      // Страницу перерисовали (элемент заменён) — ищем цель заново.
      const again = findTarget(step, true);
      if (again) return setFound({ i, el: again });
    }
    const h = el && el.isConnected ? boxOf(el) : null;
    setHole(h);
    setPlacement(place(h, panel.current?.offsetHeight ?? 220));
  }, [el, step, i]);

  useLayoutEffect(() => {
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (el) ro?.observe(el);
    if (panel.current) ro?.observe(panel.current);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      ro?.disconnect();
    };
  }, [measure, el]);

  // Фокус на основную кнопку при каждом новом шаге.
  useEffect(() => {
    if (el) primary.current?.focus({ preventScroll: true });
  }, [el]);

  // Шаг follow: клик по подсвеченной ссылке — переход и следующий шаг.
  useEffect(() => {
    if (!el || !step?.follow) return;
    const onClick = () => {
      expectNavFrom.current = pathRef.current;
      go(1);
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [el, step, go]);

  const next = useCallback(() => {
    if (step?.follow && el) {
      el.click(); // обработчик выше переведёт на следующий шаг
      return;
    }
    go(1);
  }, [step, el, go]);

  // Клавиатура: Esc, ←/→, ловушка Tab внутри панели.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close("skip");
        return;
      }
      const inField = (e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]");
      if (e.key === "ArrowRight" && !inField) {
        e.preventDefault();
        next();
        return;
      }
      if (e.key === "ArrowLeft" && !inField) {
        e.preventDefault();
        go(-1);
        return;
      }
      if (e.key === "Tab" && panel.current) {
        const f = Array.from(panel.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!f.length) return;
        const first = f[0];
        const lastEl = f[f.length - 1];
        const active = document.activeElement;
        if (!panel.current.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && active === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [close, next, go]);

  if (!step) return null;
  // Пока не найдена цель первого шага — ничего не рисуем (ни затемнения, ни панели).
  const firstPending = !found;

  const motion = reduce ? "" : "transition-[top,left,width,height] duration-200 ease-[var(--ease-out)]";
  const shown = Boolean(el && hole);
  const passClick = Boolean(step.follow && shown);

  // Блокеры кликов: четыре полосы вокруг выреза (+ сам вырез, если клик не приглашён).
  const blockers: CSSProperties[] = [];
  if (shown && hole) {
    const { top, left, width, height } = hole;
    blockers.push(
      { top: 0, left: 0, right: 0, height: Math.max(0, top) },
      { top: top + height, left: 0, right: 0, bottom: 0 },
      { top, left: 0, width: Math.max(0, left), height },
      { top, left: left + width, right: 0, height },
    );
    if (!passClick) blockers.push({ top, left, width, height });
  } else {
    blockers.push({ inset: 0 });
  }

  const sheet = placement?.mode === "sheet" ? placement : null;
  const float = placement?.mode === "float" ? placement : null;

  return (
    <div className={firstPending ? "hidden" : "fixed inset-0 z-[200]"} data-tour-root="">
      {/* Затемнение и «свет» */}
      {shown && hole ? (
        <div
          aria-hidden
          className={`pointer-events-none fixed ${motion}`}
          style={{
            top: hole.top,
            left: hole.left,
            width: hole.width,
            height: hole.height,
            boxShadow: `0 0 0 9999px ${DIM}`,
            outline: "2px solid #d8ff3e",
          }}
        />
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0" style={{ background: DIM }} />
      )}
      {blockers.map((s, k) => (
        <div key={k} aria-hidden className="fixed" style={s} onPointerDown={(e) => e.preventDefault()} />
      ))}

      <p className="sr-only" aria-live="polite">
        {shown ? `Шаг ${i + 1} из ${total}: ${step.title}` : ""}
      </p>

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-busy={!shown}
        className={[
          "fixed border-rule-strong bg-ink-2 text-chalk",
          sheet
            ? sheet.edge === "bottom"
              ? "inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)]"
              : "inset-x-0 top-0 border-b pt-[env(safe-area-inset-top)]"
            : "border",
          float && !reduce ? "transition-[top,left] duration-200 ease-[var(--ease-out)]" : "",
          placement ? "" : "invisible",
          // Пока ищем элемент следующего шага (переход между страницами) — панель прозрачна,
          // но остаётся в DOM: фокус и Esc продолжают работать.
          shown ? "" : "pointer-events-none opacity-0",
        ].join(" ")}
        style={float ? { top: float.top, left: float.left, width: float.width } : undefined}
      >
        <div className="flex items-center justify-between gap-4 border-b border-rule px-5 py-3">
          <span className="u-label flex items-center gap-2.5 text-muted">
            <span aria-hidden className="block size-2.5 bg-[#d8ff3e] outline outline-1 outline-[#0a0c11]/30" />
            {tour.label}
          </span>
          <span className="tnum u-label text-muted">
            {i + 1} из {total}
          </span>
        </div>
        <div className="px-5 pt-4 pb-5">
          <h2 id={titleId} className="font-[family-name:var(--font-display)] text-h4 font-bold">
            {step.title}
          </h2>
          <p id={bodyId} className="mt-2 text-small text-muted">
            {step.body}
          </p>
        </div>
        <div className="flex items-stretch border-t border-rule">
          <button
            type="button"
            onClick={() => close("skip")}
            className="mr-auto min-h-12 px-5 text-small text-muted underline-offset-4 transition-colors duration-150 hover:text-chalk hover:underline"
          >
            Пропустить
          </button>
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={i === 0}
            className="min-h-12 border-l border-rule px-5 text-small font-medium transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent"
          >
            Назад
          </button>
          <button
            ref={primary}
            type="button"
            onClick={next}
            className="min-h-12 bg-blue px-6 text-small font-medium text-white transition-colors duration-150 hover:bg-blue-deep"
          >
            {last ? "Готово" : "Далее"}
          </button>
        </div>
      </div>
    </div>
  );
}
