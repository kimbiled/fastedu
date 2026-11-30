"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type RefObject } from "react";
import { consentText } from "@/content/platform";
import { requestCode, type CodeState, type FormState } from "./actions";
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

/**
 * Общая обвязка формы: отправка без автосброса полей (введённое остаётся при ошибках),
 * фокус на первое поле с ошибкой, полный переход по redirectTo сразу по ответу action.
 * Переход — прямо в обработчике, а не в эффекте: после action, ставящего cookie,
 * Next перерисовывает страницу и форма может размонтироваться раньше эффекта.
 */
export function useAuthForm(serverAction: ServerAction) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state.errors);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await serverAction(state, fd);
      if (res.redirectTo) {
        setLeaving(true);
        window.location.assign(res.redirectTo);
        return;
      }
      setState(res);
    });
  };
  return { state, pending: pending || leaving, formRef, onSubmit };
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
      const res = await requestCode(phone, purpose);
      setSent(res);
      if (res.ok) {
        setCooldown(30);
        requestAnimationFrame(() => codeRef.current?.focus());
      }
    });

  const codeShown = (sent?.ok ?? false) || !!errors?.code;
  const phoneError = errors?.phone ?? (sent && !sent.ok ? sent.message : undefined);

  return (
    <div className="grid grid-cols-1 gap-y-6">
      <TextField
        id="phone"
        label="Телефон"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+7 (___) ___-__-__"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={phoneError}
        after={
          <button
            type="button"
            onClick={send}
            disabled={pending || cooldown > 0 || phone.replace(/\D/g, "").length < 10}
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
          <TextField
            id="parentPhone"
            label="Телефон родителя"
            required
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="+7 (___) ___-__-__"
            error={errors?.parentPhone}
          />
          <Check id="consentParent" required error={errors?.consentParent}>
            {consentText.parent_for_minor}
          </Check>
        </div>
      ) : null}
    </div>
  );
}
