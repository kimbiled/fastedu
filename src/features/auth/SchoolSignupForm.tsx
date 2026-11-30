"use client";

import { useEffect, useState, useTransition } from "react";
import { clearLocalDraft, useLocalDraft } from "@/components/app/useLocalDraft";
import { ROOT_DOMAIN } from "@/config/platform";
import { consentText, schoolSignup as copy } from "@/content/platform";
import { checkSlug, signupSchool, type SlugState } from "./actions";
import { ConsentFields, CredentialsFields, useAuthForm } from "./fields";
import { withHandoff } from "./handoff-client";
import { LocalDraftNote } from "./LocalDraftNote";
import { slugFormatError } from "./schemas";
import { Check, FormFootLink, FormNotice, SelectField, SubmitButton, TextField, cx } from "./ui";

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l",
  м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh",
  щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ә: "a", ғ: "g", қ: "k", ң: "n", ө: "o", ұ: "u",
  ү: "u", һ: "h", і: "i",
};

/** «Лингва Центр» → «lingva-tsentr»: подсказка адреса, пока его не трогали руками. */
function suggestSlug(name: string) {
  return name
    .toLowerCase()
    .split("")
    .map((c) => TRANSLIT[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/g, "");
}

/** Введённое сохраняется только в этом браузере и только эти поля — без пароля, кода и согласий. */
const DRAFT_KEY = "draft:signup:school";
const DRAFT_FIELDS = ["schoolName", "city", "slug", "name", "students", "method", "email", "phone"] as const;

/**
 * После регистрации — черновик стирается, и браузер сразу уходит в кабинет на поддомене
 * (одноразовый токен, без второго входа). withHandoff снаружи: он уводит со страницы.
 */
const signupAndForget = withHandoff(async (prev, fd) => {
  const res = await signupSchool(prev, fd);
  if (res.redirectTo) clearLocalDraft(DRAFT_KEY);
  return res;
});

export function SchoolSignupForm() {
  const { state, pending, formRef, onSubmit } = useAuthForm(signupAndForget);
  const localDraft = useLocalDraft(formRef, DRAFT_KEY, DRAFT_FIELDS);

  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [check, setCheck] = useState<SlugState | null>(null);
  const [checking, startCheck] = useTransition();

  // Живая проверка адреса: формат — сразу, занятость — запросом на сервер с паузой.
  useEffect(() => {
    if (!slug || slugFormatError(slug)) return;
    const t = setTimeout(() => {
      startCheck(async () => setCheck(await checkSlug(slug)));
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  const formatError = slug ? slugFormatError(slug) : null;
  const live = check && check.slug === slug ? check : null;
  const slugStatus = formatError
    ? { ok: false, message: formatError }
    : live
      ? { ok: live.ok, message: live.message }
      : slug && checking
        ? { ok: true, message: "Проверяем…" }
        : null;
  const slugError = state.errors?.slug ?? (slugStatus && !slugStatus.ok ? slugStatus.message : undefined);

  const errors = state.errors;
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-[42rem] grid-cols-1 gap-y-8">
      <LocalDraftNote at={localDraft.restoredAt} onReset={localDraft.reset} />
      <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <TextField
          id="schoolName"
          label="Название школы"
          required
          autoComplete="organization"
          placeholder="Как вас знают ученики"
          error={errors?.schoolName}
          onChange={(e) => {
            if (!slugTouched) setSlug(suggestSlug(e.target.value));
          }}
        />
        <TextField id="city" label="Город" required autoComplete="address-level2" placeholder="Например, Астана" error={errors?.city} />
      </div>

      <div>
        <label htmlFor="slug" className="u-label mb-2.5 block text-muted-paper">
          Адрес кабинета <span className="text-[var(--color-alert)]">*</span>
        </label>
        <div
          className={cx(
            "flex items-stretch border transition-colors duration-150 focus-within:border-blue",
            slugError ? "border-[var(--color-alert)]" : "border-rule-paper",
          )}
        >
          <input
            id="slug"
            name="slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="my-school"
            aria-invalid={slugError ? true : undefined}
            aria-describedby="slug-status"
            className="tnum min-w-0 flex-1 bg-transparent px-4 py-3.5 text-body text-ink placeholder:text-muted-paper focus:outline-none"
          />
          <span className="flex items-center border-l border-rule-paper px-4 text-small text-muted-paper">.{ROOT_DOMAIN}</span>
        </div>
        <p
          id="slug-status"
          role={slugError ? "alert" : "status"}
          aria-live="polite"
          className={cx("mt-2 flex items-center gap-2 text-micro", slugError ? "text-[var(--color-alert)]" : "text-muted-paper")}
        >
          {slugError ?? (slugStatus?.ok && live ? (
            <>
              <span aria-hidden className="h-2 w-2 shrink-0 bg-blue" />
              {slugStatus.message}
            </>
          ) : (
            slugStatus?.message ?? "Латиница, цифры и дефис. Ученики будут входить по этому адресу."
          ))}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <TextField id="name" label="Ваше имя" required autoComplete="name" placeholder="Владелец или директор" error={errors?.name} />
        <SelectField id="students" label="Сколько у вас учеников" options={copy.studentCounts} />
      </div>

      <CredentialsFields purpose="signup" errors={errors} initial="email" />

      <div>
        <ConsentFields errors={errors} ai={false} pdText={consentText.staff_pd} />
        <div className="mt-4">
          <Check id="consentSchool" required error={errors?.consentSchool}>
            {consentText.school_ack}
          </Check>
        </div>
      </div>

      <FormNotice>{state.formError}</FormNotice>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <SubmitButton pending={pending} pendingLabel="Создаём кабинет…">
          {copy.submit}
        </SubmitButton>
        <FormFootLink text="Вы ученик?" href="/signup/student" label="Регистрация ученика" />
      </div>
    </form>
  );
}
