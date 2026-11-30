"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDraft } from "@/components/app/useDraft";
import { loadDraftAction } from "../draft-actions";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Автосохранение формы кабинета поверх useDraft, когда страница не передаёт
 * черновик пропсом: серверная копия загружается после монтирования.
 *
 *  — локальная копия (localStorage) подхватывается сразу (это делает useDraft);
 *  — серверная копия применяется, только если она новее локальной и человек
 *    ещё ничего не ввёл — набранное никогда не затирается;
 *  — restoredAt: когда был сохранён восстановленный черновик (для плашки
 *    «Восстановлен черновик от … · Начать заново»).
 *
 * enabled = false — черновик не ведётся (например, форма редактирования).
 */
export function useRestoredDraft<T>(key: string, initial: T, { enabled = true }: { enabled?: boolean } = {}) {
  const d = useDraft<T>(enabled ? key : "draft:off", initial);
  const { set: dSet, clear: dClear, flush } = d;
  const touched = useRef(false);
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [plainValue, setPlainValue] = useState<T>(initial);
  const initialRef = useRef(initial);
  const valueRef = useRef<T>(d.value);
  const pendingClear = useRef(false);
  const value = enabled ? d.value : plainValue;

  useEffect(() => {
    valueRef.current = d.value;
    // Сброс: черновик удаляется после того, как useDraft записал новое значение,
    // иначе его отложенная запись в localStorage вернула бы старый текст.
    if (pendingClear.current) {
      pendingClear.current = false;
      void dClear();
    }
  }, [d.value, dClear]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let local: { value: T; at: string } | null = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) local = JSON.parse(raw) as { value: T; at: string };
    } catch {}
    if (local && !same(local.value, initialRef.current)) setRestoredAt(local.at);
    loadDraftAction(key)
      .then((res) => {
        if (!alive || !res || touched.current) return;
        if (local && local.at >= res.updatedAt) return;
        if (same(res.value, initialRef.current) || same(res.value, valueRef.current)) return;
        dSet(res.value as T);
        setRestoredAt(res.updatedAt);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key, enabled, dSet]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      touched.current = true;
      if (enabled) dSet(next);
      else setPlainValue(next);
    },
    [enabled, dSet],
  );

  /** «Начать заново» и после успешного создания: вернуть значения и удалить черновик. */
  const reset = useCallback(
    (to?: T) => {
      const target = to ?? initialRef.current;
      touched.current = true;
      setRestoredAt(null);
      if (!enabled) return setPlainValue(target);
      if (same(valueRef.current, target)) return void dClear();
      pendingClear.current = true;
      dSet(target);
    },
    [enabled, dSet, dClear],
  );

  /** После отправки: удалить черновик, значение оставить как есть. */
  const clear = useCallback(async () => {
    setRestoredAt(null);
    if (enabled) await dClear();
  }, [enabled, dClear]);

  /** Снова сохранить текущее значение (например, если отправка не удалась после clear). */
  const resave = useCallback(() => {
    if (enabled) dSet(valueRef.current);
  }, [enabled, dSet]);

  return {
    value,
    set,
    status: enabled ? d.status : ("idle" as const),
    savedAt: enabled ? d.savedAt : null,
    restoredAt,
    reset,
    clear,
    resave,
    flush,
  };
}
