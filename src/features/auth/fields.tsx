"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type ComponentProps, type FormEvent, type RefObject } from "react";
import { SMS_ENABLED } from "@/config/platform";
import { consentText } from "@/content/platform";
import { requestCode, type CodeState, type FormState } from "./actions";
import { checkElement, checkForm, fieldLabel, formatPhone, localDigits } from "./live-check";
import { ADULT_AGE, ageFrom, type Method } from "./schemas";
import { Check, Chips, TextField, cx } from "./ui";

type Errors = Record<string, string> | undefined;

/** После ответа сервера с ошибками — фокус на первое поле с ошибкой. */
export function useFocusFirstError(formRef: RefObject<HTMLFormElement | null>, errors: Errors) {
  useEffect(() => {
    if (!errors) return;
    const first = Object.keys(errors)[0];
    if (!first) return;
    const el = formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`);
    el?.focus();
  }, [errors, formRef]);
}

type ServerAction = (s: FormState, fd: FormData) => Promise<FormState>;

type FieldEl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isBlank = (el: FieldEl) => (el.type === "tel" ? !localDigits(el.value) : !el.value.trim());

const plural = (n: number) =>
  n % 10 === 1 && n % 100 !== 11 ? "поле" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "поля" : "полей";

/**
 * Общая обвязка формы: отправка без автосброса полей (введённое остаётся при ошибках),
 * фокус на первое поле с ошибкой, полный переход по redirectTo сразу по ответу action.
 * Переход — прямо в обработчике, а не в эффекте: после action, ставящего cookie,
 * Next перерисовывает страницу и форма может размонтироваться раньше эффекта.
 *
 * Подсказки в браузере (live-check.ts): поле проверяется, когда из него уходят
 * (если в нём что-то введено), а показанная ошибка пересчитывается на каждый ввод
 * и исчезает, как только поле исправлено. Перед отправкой проверяется вся форма —
 * со сводкой «Проверьте 3 поля: …». Сервер всё равно проверяет всё сам.
 */
export function useAuthForm(serverAction: ServerAction) {
  const [state, setState] = useState<FormState>({});
  /** Ошибки из браузера; null — поле исправлено (перекрывает старую ошибку сервера). */
  const [live, setLive] = useState<Record<string, string | null>>({});
  /** Подписи полей для сводки — запоминаются при неудачной отправке. */
  const [labels, setLabels] = useState<Record<string, string> | null>(null);
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state.errors);

  const errors = useMemo(() => {
    const out: Record<string, string> = {};
    for (const k of new Set([...Object.keys(state.errors ?? {}), ...Object.keys(live)])) {
      const v = k in live ? live[k] : state.errors?.[k];
      if (v) out[k] = v;
    }
    return Object.keys(out).length ? out : undefined;
  }, [state.errors, live]);

  const shownRef = useRef(errors);
  useEffect(() => {
    shownRef.current = errors;
  }, [errors]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const recheck = (target: EventTarget | null, force: boolean) => {
      const el = target as FieldEl | null;
      if (!el || !("name" in el) || !el.name) return;
      const shown = !!shownRef.current?.[el.name];
      if (!shown && !force) return;
      const e = checkElement(el, form);
      if (e === undefined) return;
      setLive((prev) => (prev[el.name] === e ? prev : { ...prev, [el.name]: e }));
    };
    const onBlur = (ev: FocusEvent) => {
      const el = ev.target as FieldEl | null;
      if (!el || !("name" in el) || el.type === "checkbox" || el.type === "radio") return;
      recheck(el, !isBlank(el));
    };
    const onInput = (ev: Event) => recheck(ev.target, false);
    // Поле исчезло с экрана (сменили способ входа, исчез блок родителя) — его ошибка больше не показывается.
    let frame = 0;
    const prune = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const gone = Object.keys(shownRef.current ?? {}).filter((k) => !form.querySelector(`[name="${k}"]:not([type="hidden"])`));
        if (gone.length) setLive((prev) => ({ ...prev, ...Object.fromEntries(gone.map((k) => [k, null])) }));
      });
    };
    form.addEventListener("focusout", onBlur);
    form.addEventListener("input", onInput);
    form.addEventListener("change", onInput);
    form.addEventListener("change", prune);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("focusout", onBlur);
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onInput);
      form.removeEventListener("change", prune);
    };
  }, []);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const client = checkForm(form);
    const names = Object.keys(client);
    if (names.length) {
      setState({});
      setLive(client);
      setLabels(Object.fromEntries(names.map((n) => [n, fieldLabel(form, n)])));
      form.querySelector<HTMLElement>(`[name="${names[0]}"]:not([type="hidden"])`)?.focus();
      return;
    }
    setLive({});
    setLabels(null);
    const fd = new FormData(form);
    start(async () => {
      let res: FormState;
      try {
        res = await serverAction(state, fd);
      } catch {
        res = {
          formError:
            "Сервер не ответил — проверьте интернет и нажмите ещё раз. Введённые данные остались в форме. Если повторяется — напишите нам.",
        };
      }
      if (res.redirectTo) {
        setLeaving(true);
        window.location.assign(res.redirectTo);
        return;
      }
      setState(res);
    });
  };

  // Сводка — только после неудачной отправки и только по ещё не исправленным полям.
  const left = labels && errors ? [...new Set(Object.keys(errors).filter((k) => k in labels).map((k) => labels[k]))] : [];
  const summary = left.length
    ? `Проверьте ${left.length} ${plural(left.length)}: ${left.join(", ")}. Подсказка — под каждым полем.`
    : undefined;

  return { state: { ...state, errors, formError: state.formError ?? summary }, pending: pending || leaving, formRef, onSubmit };
}

/**
 * Телефон с маской: «+7 » появляется при фокусе и не стирается, номер
 * оформляется как +7 (701) 123-45-67 при вводе и вставке («8 701…» тоже понимается).
 * Без value/onValue хранит значение сам.
 */
export function PhoneField({
  value,
  onValue,
  ...field
}: Omit<ComponentProps<typeof TextField>, "value" | "onChange" | "onFocus" | "onBlur" | "onPaste" | "type" | "inputMode"> & {
  value?: string;
  onValue?: (v: string) => void;
}) {
  const [own, setOwn] = useState("");
  const v = value ?? own;
  const set = onValue ?? setOwn;
  return (
    <TextField
      {...field}
      type="tel"
      inputMode="tel"
      placeholder="+7 (___) ___-__-__"
      value={v}
      onChange={(e) => set(e.target.value === "" ? "" : formatPhone(e.target.value))}
      onPaste={(e) => {
        e.preventDefault();
        set(formatPhone(e.clipboardData.getData("text")));
      }}
      onFocus={() => {
        if (!v) set("+7 ");
      }}
      onBlur={() => {
        if (!localDigits(v)) set("");
      }}
    />
  );
}

export const METHOD_OPTIONS: { value: Method; label: string }[] = [
  { value: "phone", label: "Телефон и код" },
  { value: "email", label: "Почта и пароль" },
];

/** Телефон + «Получить код» + поле кода. Код в разработке печатается в консоль сервера. */
export function PhoneCodeFields({
  purpose,
  errors,
  defaultPhone,
}: {
  purpose: "login" | "signup";
  errors: Errors;
  defaultPhone?: string;
}) {
  const [phone, setPhone] = useState(defaultPhone ?? "");
  const [sent, setSent] = useState<CodeState | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [pending, start] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = () =>
    start(async () => {
      let res: CodeState;
      try {
        res = await requestCode(phone, purpose);
      } catch {
        res = { ok: false, message: "Не получилось отправить код — сервер не ответил. Попробуйте ещё раз через минуту." };
      }
      setSent(res);
      if (res.ok) {
        setCooldown(30);
        requestAnimationFrame(() => codeRef.current?.focus());
      }
    });

  const codeShown = (sent?.ok ?? false) || !!errors?.code;
  const phoneError = errors?.phone ?? (sent && !sent.ok ? sent.message : undefined);
  const digits = localDigits(phone).length;

  return (
    <div className="grid grid-cols-1 gap-y-6">
      <PhoneField
        id="phone"
        label="Телефон"
        required
        autoComplete="tel"
        value={phone}
        onValue={setPhone}
        error={phoneError}
        hint={digits > 0 && digits < 10 ? `Введено ${digits} из 10 цифр после +7.` : "Номер Казахстана: +7 и 10 цифр. Пришлём код в SMS."}
        after={
          <button
            type="button"
            onClick={send}
            disabled={pending || cooldown > 0 || digits < 10}
            className="u-label shrink-0 border border-ink px-4 text-ink transition-colors duration-150 hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-45"
          >
            {pending ? "Отправляем…" : cooldown > 0 ? <span className="tnum">Ещё раз · {cooldown}</span> : sent?.ok ? "Ещё раз" : "Получить код"}
          </button>
        }
      />
      {sent?.ok ? (
        <p role="status" className="-mt-3 text-micro text-muted-paper">
          {sent.message}
        </p>
      ) : null}
      {codeShown ? (
        <TextField
          ref={codeRef}
          id="code"
          label="Код из сообщения"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="6 цифр"
          className="max-w-[14rem]"
          error={errors?.code}
        />
      ) : (
        <input type="hidden" name="code" value="" />
      )}
    </div>
  );
}

export function EmailPasswordFields({
  errors,
  defaultEmail,
  newPassword,
}: {
  errors: Errors;
  defaultEmail?: string;
  newPassword?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
      <TextField
        id="email"
        label="Почта"
        required
        type="email"
        autoComplete={newPassword ? "email" : "username"}
        placeholder="name@example.kz"
        defaultValue={defaultEmail}
        error={errors?.email}
      />
      <TextField
        id="password"
        label="Пароль"
        required
        type="password"
        autoComplete={newPassword ? "new-password" : "current-password"}
        placeholder={newPassword ? "Минимум 8 символов" : "Ваш пароль"}
        hint={newPassword ? "Минимум 8 символов. Надёжнее — буквы и цифры." : undefined}
        error={errors?.password}
      />
    </div>
  );
}

/** Переключатель способа + соответствующие поля. */
export function CredentialsFields({
  purpose,
  errors,
  initial = "phone",
  defaultEmail,
  defaultPhone,
}: {
  purpose: "login" | "signup";
  errors: Errors;
  initial?: Method;
  defaultEmail?: string;
  defaultPhone?: string;
}) {
  const [method, setMethod] = useState<Method>(initial);
  if (!SMS_ENABLED) {
    return (
      <div className="grid grid-cols-1 gap-y-3">
        <input type="hidden" name="method" value="email" />
        <EmailPasswordFields errors={errors} defaultEmail={defaultEmail} newPassword={purpose === "signup"} />
        <p className="text-micro text-muted-paper">Вход по SMS-коду появится позже — пока используйте почту и пароль.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-y-6">
      <Chips
        name="method"
        legend={purpose === "login" ? "Как войти" : "Как вы будете входить"}
        options={METHOD_OPTIONS}
        value={method}
        onChange={setMethod}
      />
      {method === "phone" ? (
        <PhoneCodeFields purpose={purpose} errors={errors} defaultPhone={defaultPhone} />
      ) : (
        <EmailPasswordFields errors={errors} defaultEmail={defaultEmail} newPassword={purpose === "signup"} />
      )}
    </div>
  );
}

/** Дата рождения; сообщает наверх, несовершеннолетний ли человек. */
export function BirthDateField({
  errors,
  onMinorChange,
}: {
  errors: Errors;
  onMinorChange: (minor: boolean) => void;
}) {
  const max = new Date().toISOString().slice(0, 10);
  return (
    <TextField
      id="birthDate"
      label="Дата рождения"
      required
      type="date"
      min="1920-01-01"
      max={max}
      error={errors?.birthDate}
      hint="До 18 лет понадобится согласие родителя."
      onChange={(e) => {
        const a = ageFrom(e.target.value);
        onMinorChange(a !== null && a < ADULT_AGE);
      }}
    />
  );
}

/** Согласия. Для несовершеннолетнего — телефон и согласие родителя. */
export function ConsentFields({
  errors,
  pd = true,
  ai = true,
  minor = false,
  pdText = consentText.pd_processing,
}: {
  errors: Errors;
  pd?: boolean;
  ai?: boolean;
  minor?: boolean;
  pdText?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-y-4 border-t border-rule-paper pt-6">
      {pd ? (
        <Check id="consentPd" required error={errors?.consentPd}>
          {pdText}
        </Check>
      ) : null}
      {ai ? (
        <Check id="consentAi" required error={errors?.consentAi}>
          {consentText.cross_border_ai}
        </Check>
      ) : null}
      {minor ? (
        <div className={cx("mt-2 grid grid-cols-1 gap-y-4 border border-ink p-5")}>
          <p className="text-small text-ink">
            Вам меньше 18 лет. По закону РК согласие на обработку данных даёт родитель или законный представитель.
          </p>
          <PhoneField
            id="parentPhone"
            label="Телефон родителя"
            required
            autoComplete="off"
            error={errors?.parentPhone}
            hint="Номер мамы, папы или законного представителя — не ваш."
          />
          <Check id="consentParent" required error={errors?.consentParent}>
            {consentText.parent_for_minor}
          </Check>
        </div>
      ) : null}
    </div>
  );
}
