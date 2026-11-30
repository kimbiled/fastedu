"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearStateAction, saveStateAction } from "@/lib/user-state-actions";

export type DraftStatus = "idle" | "dirty" | "saving" | "saved" | "error";

/**
 * Автосохранение черновика: мгновенно в localStorage (на случай обрыва сети),
 * через `delay` мс — на сервер (виден с любого устройства).
 *
 *   const d = useDraft(`draft:homework:${assignmentId}`, initialFromServer?.value ?? "", initialFromServer?.updatedAt);
 *   <Textarea value={d.value} onChange={e => d.set(e.target.value)} />
 *   <DraftIndicator status={d.status} savedAt={d.savedAt} />
 *   после отправки формы: d.clear()
 *
 * Серверный черновик страница читает через getState(key) из "@/lib/user-state".
 */
export function useDraft<T>(key: string, initial: T, initialSavedAt?: string | null, delay = 1000) {
  const [value, setValue] = useState<T>(initial);
  const [status, setStatus] = useState<DraftStatus>(initialSavedAt ? "saved" : "idle");
  const [savedAt, setSavedAt] = useState<string | null>(initialSavedAt ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<T>(initial);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setStatus("saving");
    const res = await saveStateAction(key, latest.current);
    if (res.ok) {
      setSavedAt(res.savedAt);
      setStatus("saved");
    } else setStatus("error");
  }, [key]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        latest.current = v;
        try {
          localStorage.setItem(key, JSON.stringify({ value: v, at: new Date().toISOString() }));
        } catch {}
        return v;
      });
      setStatus("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [key, delay, flush],
  );

  const clear = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      localStorage.removeItem(key);
    } catch {}
    setStatus("idle");
    setSavedAt(null);
    await clearStateAction(key);
  }, [key]);

  // После монтирования: локальная копия новее серверной? (сеть пропала до сохранения) — берём её.
  // Читаем в эффекте, а не при рендере: на сервере localStorage нет, иначе ошибка гидратации.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const local = JSON.parse(raw) as { value: T; at: string };
      if (!initialSavedAt || local.at > initialSavedAt) {
        latest.current = local.value;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- разовая синхронизация с localStorage
        setValue(local.value);
        setStatus("dirty");
        timer.current = setTimeout(() => void flush(), delay);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- только при смене ключа
  }, [key]);

  // Не потерять последние символы при уходе со страницы.
  useEffect(() => {
    const onHide = () => {
      if (timer.current) void flush();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush]);

  return { value, set, status, savedAt, flush, clear };
}
