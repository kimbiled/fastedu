"use client";

import type { FormState } from "./actions";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

/**
 * Обёртка server action регистрации школы: если сервер выдал одноразовый токен,
 * браузер отправляет его обычной формой (POST, полный переход) на поддомен школы —
 * там ставится сессия и открывается кабинет. Токен идёт в теле запроса, не в адресе.
 * Без токена — прежнее поведение (redirectTo на форму входа).
 */
export function withHandoff(action: Action): Action {
  return async (state, fd) => {
    const res = await action(state, fd);
    const h = res.handoff;
    if (!h) return res;
    const form = document.createElement("form");
    form.method = "POST";
    form.action = h.action;
    form.hidden = true;
    const fields: Record<string, string | undefined> = { token: h.token, email: h.email, phone: h.phone };
    for (const [name, value] of Object.entries(fields)) {
      if (!value) continue;
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.append(input);
    }
    document.body.append(form);
    form.submit();
    // Кнопка остаётся в состоянии «отправка», пока браузер уходит на поддомен.
    return new Promise<FormState>(() => {});
  };
}
