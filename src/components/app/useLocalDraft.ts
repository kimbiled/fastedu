"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * Черновик формы только в этом браузере (localStorage) — для форм, где сессии
 * ещё нет (регистрация). Сохраняются лишь поля из белого списка `fields`:
 * пароли, коды из SMS и согласия сюда не попадают никогда.
 *
 * Работает с обычными и с управляемыми React-полями: значение ставится
 * нативным сеттером и событием input/change, так что onChange формы срабатывает.
 *
 *   const { restoredAt, reset } = useLocalDraft(formRef, "draft:signup:school", ["schoolName", "city"]);
 *   после успешной отправки: clearLocalDraft("draft:signup:school")
 */

/** Поля, которые нельзя сохранять ни при каких настройках. */
const NEVER = /pass|code|otp|consent|token|secret/i;

type Saved = { value: Record<string, string>; at: string };

export function clearLocalDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function controls(form: HTMLFormElement, name: string) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => "name" in el && (el as HTMLInputElement).name === name,
  );
}

function collect(form: HTMLFormElement, fields: readonly string[]) {
  const out: Record<string, string> = {};
  for (const name of fields) {
    if (NEVER.test(name)) continue;
    const els = controls(form, name);
    const radio = els.find((el) => el instanceof HTMLInputElement && el.type === "radio" && el.checked);
    const el = radio ?? els.find((e) => !(e instanceof HTMLInputElement) || (e.type !== "radio" && e.type !== "hidden" && e.type !== "password"));
    if (el && el.value) out[name] = el.value;
  }
  return out;
}

function setNative(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function apply(form: HTMLFormElement, value: Record<string, string>, fields: readonly string[]) {
  // Сначала переключатели (способ входа и т.п.) — от них зависит, какие поля есть в форме.
  for (const name of fields) {
    const v = value[name];
    if (v == null) continue;
    const radio = controls(form, name).find((el) => el instanceof HTMLInputElement && el.type === "radio" && el.value === v) as HTMLInputElement | undefined;
    if (radio && !radio.checked) radio.click();
  }
  requestAnimationFrame(() => {
    for (const name of fields) {
      const v = value[name];
      if (v == null || NEVER.test(name)) continue;
      const el = controls(form, name).find((e) => !(e instanceof HTMLInputElement) || (e.type !== "radio" && e.type !== "hidden" && e.type !== "password"));
      if (el && el.value !== v) setNative(el, v);
    }
  });
}

export function useLocalDraft(formRef: RefObject<HTMLFormElement | null>, key: string, fields: readonly string[], delay = 400) {
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const fieldsKey = fields.join(",");

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const list = fieldsKey.split(",");
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        if (saved?.value && Object.keys(saved.value).length) {
          apply(form, saved.value, list);
          // eslint-disable-next-line react-hooks/set-state-in-effect -- разовая синхронизация с localStorage
          setRestoredAt(saved.at);
        }
      }
    } catch {}

    let timer: ReturnType<typeof setTimeout> | null = null;
    const write = () => {
      timer = null;
      try {
        const value = collect(form, list);
        if (Object.keys(value).length) localStorage.setItem(key, JSON.stringify({ value, at: new Date().toISOString() } satisfies Saved));
        else localStorage.removeItem(key);
      } catch {}
    };
    const schedule = (e: Event) => {
      const name = (e.target as HTMLInputElement | null)?.name;
      if (!name || !list.includes(name)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(write, delay);
    };
    const flush = () => {
      if (timer) {
        clearTimeout(timer);
        write();
      }
    };
    form.addEventListener("input", schedule);
    form.addEventListener("change", schedule);
    form.addEventListener("focusout", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      if (timer) clearTimeout(timer);
      form.removeEventListener("input", schedule);
      form.removeEventListener("change", schedule);
      form.removeEventListener("focusout", flush);
      window.removeEventListener("pagehide", flush);
    };
  }, [formRef, key, fieldsKey, delay]);

  /** «Очистить»: удалить сохранённое и опустошить текстовые поля. */
  const reset = useCallback(() => {
    clearLocalDraft(key);
    setRestoredAt(null);
    const form = formRef.current;
    if (!form) return;
    for (const name of fieldsKey.split(",")) {
      const el = controls(form, name).find((e) => !(e instanceof HTMLInputElement) || (e.type !== "radio" && e.type !== "hidden" && e.type !== "password"));
      if (el && el.value) setNative(el, "");
    }
    // Пустые поля сами сохранились бы как «ничего» — подчистим и это.
    setTimeout(() => clearLocalDraft(key), delay + 50);
  }, [formRef, key, fieldsKey, delay]);

  return { restoredAt, reset };
}
