"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { RegMarks } from "./primitives";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Модальное окно: ловушка фокуса, Esc, возврат фокуса на триггер,
 * блокировка прокрутки без скачка из-за исчезнувшего скроллбара.
 * Выходит тем же путём, которым вошло.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  children,
  width = "max-w-[720px]",
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  width?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  /**
   * Открытость держим ещё и в ref: эффект ниже должен срабатывать на смену
   * `open`, а не на каждый ререндер. Иначе анимация закрытия сбрасывалась бы
   * сама себя, а ссылка на триггер затиралась бы кнопкой внутри окна —
   * и фокус после закрытия уходил бы в body.
   */
  const openedRef = useRef(false);

  const finishClose = useCallback(() => {
    openedRef.current = false;
    setMounted(false);
    setClosing(false);
    const target = restoreRef.current;
    restoreRef.current = null;
    // Возвращаем фокус на триггер до того, как React уберёт окно из DOM.
    target?.focus();
  }, []);

  const requestClose = useCallback(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      finishClose();
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(() => {
      finishClose();
      onClose();
    }, 180);
  }, [finishClose, onClose]);

  useEffect(() => {
    if (open && !openedRef.current) {
      openedRef.current = true;
      restoreRef.current = document.activeElement as HTMLElement | null;
      setMounted(true);
      setClosing(false);
    } else if (!open && openedRef.current) {
      // Закрытие извне, минуя requestClose.
      finishClose();
    }
  }, [open, finishClose]);

  // Блокировка прокрутки страницы под окном.
  useEffect(() => {
    if (!mounted) return;
    const { body, documentElement } = document;
    const gap = window.innerWidth - documentElement.clientWidth;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    body.style.overflow = "hidden";
    if (gap > 0) body.style.paddingRight = `${gap}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, [mounted]);

  // Клавиатура: Esc закрывает, Tab не выходит за пределы окна.
  useEffect(() => {
    if (!mounted) return;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => n.offsetParent !== null,
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mounted, requestClose]);

  if (!mounted) return null;
  const state = closing ? "closing" : "open";

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center">
      <div
        data-veil
        data-state={state}
        onClick={requestClose}
        className="absolute inset-0 bg-ink/85"
        aria-hidden
      />
      <div
        ref={panelRef}
        data-sheet
        data-state={state}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative m-0 w-full ${width} max-h-[92dvh] overflow-y-auto border border-rule-strong bg-ink-2 sm:m-6`}
      >
        <RegMarks />
        <button
          type="button"
          onClick={requestClose}
          aria-label="Закрыть окно"
          className="absolute right-0 top-0 z-10 flex h-12 w-12 items-center justify-center border-b border-l border-rule text-muted transition-colors duration-150 hover:bg-blue hover:text-chalk"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
