"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ThemeToggle } from "@/components/app/ThemeToggle";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* Настройки экрана экзамена в localStorage — без эффектов, через useSyncExternalStore */
const prefListeners = new Set<() => void>();
const prefMemory = new Map<string, string>();
function prefRead(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? prefMemory.get(key) ?? null;
  } catch {
    return prefMemory.get(key) ?? null;
  }
}
export function writePref(key: string, v: string) {
  prefMemory.set(key, v);
  try {
    localStorage.setItem(key, v);
  } catch {
    /* приватный режим — настройка до перезагрузки */
  }
  prefListeners.forEach((l) => l());
}
function prefSubscribe(l: () => void) {
  prefListeners.add(l);
  return () => {
    prefListeners.delete(l);
  };
}
/** Настройка этого браузера (размер текста, контраст, ширина колонок, громкость). null — не задана. */
export function usePref(key: string): string | null {
  return useSyncExternalStore(prefSubscribe, () => prefRead(key), () => null);
}

export type ExamSize = "md" | "lg" | "xl";
export type ExamContrast = "normal" | "high";

/** Закрытие поповера по клику вне и по Esc с возвратом фокуса. */
function useDismiss(open: boolean, close: () => void, box: React.RefObject<HTMLElement | null>, trigger: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, close, box, trigger]);
}

/** «Аа»: размер текста, контраст и тема — как настройки на компьютерном экзамене. */
export function ExamSettings({
  size,
  setSize,
  contrast,
  setContrast,
  theme,
}: {
  size: ExamSize;
  setSize: (s: ExamSize) => void;
  contrast: ExamContrast;
  setContrast: (c: ExamContrast) => void;
  theme: "paper" | "board";
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useDismiss(open, () => setOpen(false), box, btn);

  const seg = (on: boolean) =>
    cx("inline-flex min-h-9 flex-1 items-center justify-center px-3 text-small transition-colors duration-150", on ? "bg-chalk text-ink" : "text-muted hover:text-chalk");

  return (
    <div className="relative flex items-stretch">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Настройки экрана: размер текста, контраст, тема"
        onClick={() => setOpen((x) => !x)}
        className="flex min-w-12 items-center justify-center px-3 font-[family-name:var(--font-display)] text-small font-bold transition-colors hover:bg-ink-2 aria-expanded:bg-ink-2"
      >
        Аа
      </button>
      {open ? (
        <div ref={box} id={id} className="absolute top-full right-0 z-[96] w-72 border border-rule-strong bg-ink-2 p-4 text-chalk max-sm:fixed max-sm:inset-x-2 max-sm:top-16 max-sm:w-auto">
          <div className="text-micro text-muted">Размер текста</div>
          <div role="radiogroup" aria-label="Размер текста" className="mt-2 flex border border-rule-strong">
            {(
              [
                ["md", "A", "Обычный"],
                ["lg", "A+", "Крупный"],
                ["xl", "A++", "Очень крупный"],
              ] as const
            ).map(([v, l, t]) => (
              <button key={v} type="button" role="radio" aria-checked={size === v} aria-label={t} onClick={() => setSize(v)} className={seg(size === v)}>
                {l}
              </button>
            ))}
          </div>
          <div className="mt-4 text-micro text-muted">Контраст</div>
          <div role="radiogroup" aria-label="Контраст" className="mt-2 flex border border-rule-strong">
            <button type="button" role="radio" aria-checked={contrast === "normal"} onClick={() => setContrast("normal")} className={seg(contrast === "normal")}>
              Обычный
            </button>
            <button type="button" role="radio" aria-checked={contrast === "high"} onClick={() => setContrast("high")} className={seg(contrast === "high")}>
              Жёлтый на чёрном
            </button>
          </div>
          <div className="mt-4 text-micro text-muted">Тема</div>
          <ThemeToggle initial={theme} className="mt-2" />
        </div>
      ) : null}
    </div>
  );
}

/** Боковая панель-справочник (SAT: формулы). */
export function SidePanel({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      className="absolute inset-y-0 right-0 z-[94] flex w-full max-w-md flex-col border-l border-rule-strong bg-ink-2 text-chalk focus:outline-none"
    >
      <div className="flex min-h-12 items-center justify-between border-b border-rule pl-5">
        <h2 className="u-label text-muted">{title}</h2>
        <button type="button" onClick={onClose} className="min-h-12 px-5 text-small text-muted hover:text-chalk">
          Закрыть
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
    </aside>
  );
}

/** Справочный лист формул Digital SAT Math. */
export function SatFormulas() {
  const rows: [string, string][] = [
    ["Круг", "A = πr²   C = 2πr"],
    ["Прямоугольник", "A = ℓw"],
    ["Треугольник", "A = ½·bh"],
    ["Теорема Пифагора", "c² = a² + b²"],
    ["Треугольник 30°-60°-90°", "катеты x и x√3, гипотенуза 2x"],
    ["Треугольник 45°-45°-90°", "катеты s и s, гипотенуза s√2"],
    ["Прямоугольный параллелепипед", "V = ℓwh"],
    ["Цилиндр", "V = πr²h"],
    ["Шар", "V = 4/3·πr³"],
    ["Конус", "V = 1/3·πr²h"],
    ["Пирамида", "V = 1/3·ℓwh"],
  ];
  return (
    <div className="space-y-5 text-small">
      <dl className="divide-y divide-rule border-y border-rule">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[10rem_1fr] gap-3 py-2.5">
            <dt className="text-muted">{k}</dt>
            <dd className="tnum font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-2 text-muted">
        <li>Полный угол — 360°, или 2π радиан.</li>
        <li>Сумма углов треугольника — 180°.</li>
      </ul>
    </div>
  );
}
