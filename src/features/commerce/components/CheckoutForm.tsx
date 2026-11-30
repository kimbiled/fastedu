"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button, cx, Field, Input, Notice } from "@/components/app/ui";
import { consentText } from "@/content/platform";
import { useAuthForm } from "@/features/auth/fields";
import { ADULT_AGE, ageFrom } from "@/features/auth/schemas";
import { sendCheckoutCode, type CheckoutState } from "../actions";
import { fmtKzt } from "../products";

type Method = { id: string; label: string; terms?: readonly number[] };
type Gaps = { pd: boolean; ai: boolean; birthDate: boolean; parent: boolean };

/**
 * Оформление покупки на витрине. Без входа: имя, дата рождения, телефон с кодом, согласия.
 * Вошедшему на этом поддомене — только телефон для счёта Kaspi и недостающие согласия.
 * Цену и доступные способы оплаты решает сервер; здесь они только показываются.
 */
export function CheckoutForm({
  slug,
  action,
  methods,
  priceKzt,
  signedIn,
}: {
  slug: string;
  action: (prev: CheckoutState, fd: FormData) => Promise<CheckoutState>;
  methods: Method[];
  priceKzt: number;
  signedIn?: { name: string; phone: string | null; gaps: Gaps };
}) {
  const { state, pending, formRef, onSubmit } = useAuthForm(action);
  const e = state.errors ?? {};
  const [minor, setMinor] = useState(false);
  const [pay, setPay] = useState(methods[0]?.id ?? "");
  const gaps: Gaps = signedIn?.gaps ?? { pd: true, ai: true, birthDate: true, parent: false };
  const showMinor = minor || signedIn?.gaps.parent || !!e.parentPhone || !!e.consentParent;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-6">
      {signedIn ? (
        <p className="border-l-[3px] border-blue bg-surface-2 px-4 py-3 text-small">
          Вы вошли как <span className="font-medium">{signedIn.name}</span>. Пробник появится в вашем кабинете школы.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Имя ученика" error={e.name}>
            <Input name="name" required autoComplete="name" maxLength={80} aria-invalid={!!e.name} placeholder="Как к вам обращаться" />
          </Field>
          <BirthDate error={e.birthDate} onMinor={setMinor} />
        </div>
      )}
      {signedIn && gaps.birthDate ? <BirthDate error={e.birthDate} onMinor={setMinor} /> : null}

      {signedIn ? (
        <Field label="Телефон для счёта Kaspi" error={e.phone}>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={signedIn.phone ?? ""} aria-invalid={!!e.phone} placeholder="+7 (___) ___-__-__" />
        </Field>
      ) : (
        <PhoneCode slug={slug} errors={e} />
      )}

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-small font-medium">Способ оплаты</legend>
        {methods.length ? (
          methods.map((m) => (
            <div key={m.id} className={cx("border bg-ink-2", pay === m.id ? "border-chalk" : "border-rule-strong")}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 text-small">
                <input type="radio" name="pay" value={m.id} checked={pay === m.id} onChange={() => setPay(m.id)} className="size-4 accent-[var(--color-blue)]" />
                <span className="font-medium">{m.label}</span>
              </label>
              {m.terms && pay === m.id ? (
                <div className="flex flex-wrap gap-2 border-t border-rule px-4 py-3">
                  {m.terms.map((t, i) => (
                    <label key={t} className="relative inline-flex min-h-10 cursor-pointer items-center border border-rule-strong px-3 text-small has-[:checked]:border-blue has-[:checked]:bg-blue has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus)]">
                      <input type="radio" name="installments" value={t} defaultChecked={i === 0} className="absolute inset-0 cursor-pointer opacity-0" />
                      <span className="tnum">
                        {t} мес. · {fmtKzt(Math.ceil(priceKzt / t))}/мес
                      </span>
                    </label>
                  ))}
                  <p className="w-full text-micro text-muted">Без переплаты для вас. Одобрение — в приложении Kaspi.kz.</p>
                </div>
              ) : null}
            </div>
          ))
        ) : (
          <Notice tone="error">Оплата сейчас недоступна. Свяжитесь со школой.</Notice>
        )}
        {e.pay ? <span role="alert" className="text-micro text-alert-text">{e.pay}</span> : null}
      </fieldset>

      {gaps.pd || gaps.ai || showMinor ? (
        <div className="grid gap-4 border-t border-rule pt-5">
          {gaps.pd ? <Consent name="consentPd" error={e.consentPd}>{consentText.pd_processing}</Consent> : null}
          {gaps.ai ? <Consent name="consentAi" error={e.consentAi}>{consentText.cross_border_ai}</Consent> : null}
          {showMinor ? (
            <div className="grid gap-4 border border-rule-strong p-4">
              <p className="text-small">Ученику меньше 18 лет. По закону РК согласие на обработку данных даёт родитель или законный представитель.</p>
              <Field label="Телефон родителя" error={e.parentPhone}>
                <Input name="parentPhone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!e.parentPhone} placeholder="+7 (___) ___-__-__" />
              </Field>
              <Consent name="consentParent" error={e.consentParent}>{consentText.parent_for_minor}</Consent>
            </div>
          ) : null}
        </div>
      ) : null}

      {state.formError ? <Notice tone="error">{state.formError}</Notice> : null}

      <Button type="submit" disabled={pending || !methods.length} className="w-full sm:w-auto">
        {pending ? "Оформляем…" : <>Перейти к оплате · <span className="tnum">{fmtKzt(priceKzt)}</span></>}
      </Button>
    </form>
  );
}

function BirthDate({ error, onMinor }: { error?: string; onMinor: (m: boolean) => void }) {
  return (
    <Field label="Дата рождения" error={error} hint="До 18 лет понадобится согласие родителя">
      <Input
        name="birthDate"
        type="date"
        required
        min="1920-01-01"
        aria-invalid={!!error}
        onChange={(ev) => {
          const a = ageFrom(ev.target.value);
          onMinor(a !== null && a < ADULT_AGE);
        }}
      />
    </Field>
  );
}

function Consent({ name, error, children }: { name: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-small leading-relaxed">
        <input type="checkbox" name={name} required aria-invalid={!!error} className="mt-1 size-5 shrink-0 accent-[var(--color-blue)]" />
        <span>{children}</span>
      </label>
      {error ? <span role="alert" className="mt-1 block pl-8 text-micro text-alert-text">{error}</span> : null}
    </div>
  );
}

/** Телефон + «Получить код» + поле кода. Код в разработке печатается в консоль сервера. */
function PhoneCode({ slug, errors }: { slug: string; errors: Record<string, string> }) {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<{ ok: boolean; message: string } | null>(null);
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
      const r = await sendCheckoutCode(slug, phone);
      setSent(r);
      if (r.ok) {
        setCooldown(30);
        requestAnimationFrame(() => codeRef.current?.focus());
      }
    });

  const phoneError = errors.phone ?? (sent && !sent.ok ? sent.message : undefined);
  const showCode = (sent?.ok ?? false) || !!errors.code;
  return (
    <div className="grid gap-4">
      <Field label="Телефон" error={phoneError} hint="Подтвердим кодом. По этому номеру вы будете входить в кабинет школы.">
        <div className="flex gap-2">
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={phone}
            onChange={(ev) => setPhone(ev.target.value)}
            aria-invalid={!!phoneError}
            placeholder="+7 (___) ___-__-__"
          />
          <Button
            type="button"
            tone="secondary"
            onClick={send}
            disabled={pending || cooldown > 0 || phone.replace(/\D/g, "").length < 10}
            className="shrink-0 px-4"
          >
            {pending ? "Отправляем…" : cooldown > 0 ? <span className="tnum">Ещё раз · {cooldown}</span> : sent?.ok ? "Ещё раз" : "Получить код"}
          </Button>
        </div>
      </Field>
      {sent?.ok ? (
        <p role="status" className="-mt-2 text-micro text-muted">
          {sent.message}
        </p>
      ) : null}
      {showCode ? (
        <Field label="Код из сообщения" error={errors.code}>
          <Input ref={codeRef} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required aria-invalid={!!errors.code} placeholder="6 цифр" className="max-w-[12rem] tnum" />
        </Field>
      ) : (
        <input type="hidden" name="code" value="" />
      )}
    </div>
  );
}
