/**
 * Подсказки к полям форм входа и регистрации прямо в браузере — подробнее,
 * чем серверные сообщения: что именно не так и как исправить.
 * Решение по-прежнему принимает сервер (schemas.ts); здесь только UX.
 */
import { ageFrom, slugFormatError } from "./schemas";

/* ── Телефон: маска +7 (___) ___-__-__ ─────────────────────────────── */

/** 10 цифр номера после +7 из любого ввода: «8 701…», «+7701…», «701…». */
export function localDigits(raw: string): string {
  const s = raw.trim();
  const d = s.replace(/\D/g, "");
  let local: string;
  if (s.startsWith("+")) local = d.slice(1);
  // Первая цифра 7/8 в пустом поле или вставка 11 цифр — это код страны.
  else if ((d.length === 1 || d.length >= 11) && /^[78]/.test(d)) local = d.slice(1);
  else local = d;
  // Номера РК после +7 не начинаются с 8 — это привычная «8» вместо «+7».
  if (local.startsWith("8")) local = local.slice(1);
  return local.slice(0, 10);
}

/** «7011234567» → «+7 (701) 123-45-67». Разделители — только когда есть следующая цифра. */
export function formatPhone(raw: string): string {
  const l = localDigits(raw);
  if (!l) return "+7 ";
  let out = `+7 (${l.slice(0, 3)}`;
  if (l.length > 3) out += `) ${l.slice(3, 6)}`;
  if (l.length > 6) out += `-${l.slice(6, 8)}`;
  if (l.length > 8) out += `-${l.slice(8, 10)}`;
  return out;
}

/* ── Проверки полей ────────────────────────────────────────────────── */

const EMAIL_TYPOS: Record<string, string> = {
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.ru": "gmail.com",
  "mial.ru": "mail.ru",
  "mail.r": "mail.ru",
  "yandex.r": "yandex.ru",
  "icloud.co": "icloud.com",
  "outlook.co": "outlook.com",
};

function checkEmail(v: string): string | null {
  const s = v.trim();
  if (!s) return "Укажите почту.";
  if (/\s/.test(s)) return "В адресе почты не должно быть пробелов.";
  if (/[а-яёәғқңөұүһі]/i.test(s)) return "Адрес почты пишется латиницей — проверьте раскладку.";
  const at = s.split("@");
  if (at.length === 1) return "В адресе нет «@». Пример: name@gmail.com";
  if (at.length > 2) return "В адресе может быть только один знак «@».";
  const [user, domain] = at;
  if (!user) return "Перед «@» должно быть имя ящика, например name@gmail.com";
  if (!domain) return "После «@» укажите почтовый сервис, например gmail.com или mail.ru";
  if (!domain.includes(".")) return `После «@» не хватает точки и домена: ${domain}.com? ${domain}.kz?`;
  if (/\.\.|^\.|\.$/.test(domain)) return "Проверьте точки в адресе после «@».";
  const fix = EMAIL_TYPOS[domain.toLowerCase()];
  if (fix) return `Похоже на опечатку — может быть, ${user}@${fix}?`;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s)) return "Проверьте адрес почты, например name@gmail.com";
  return null;
}

function checkNewPassword(v: string): string | null {
  if (!v) return "Придумайте пароль — минимум 8 символов.";
  if (v.length < 8) return `Пароль слишком короткий: ${v.length} из 8 символов.`;
  if (v.length > 128) return "Пароль слишком длинный — максимум 128 символов.";
  if (/^\s|\s$/.test(v)) return "Уберите пробелы в начале и в конце пароля.";
  return null;
}

function checkPhone(v: string, who: "self" | "parent"): string | null {
  const l = localDigits(v);
  if (!l) return who === "parent" ? "Укажите телефон родителя." : "Укажите номер телефона.";
  if (!/^[67]/.test(l)) return "После +7 номер начинается с 7 или 6, например +7 (701) 123-45-67.";
  if (l.length < 10) return `Не хватает цифр: введено ${l.length} из 10 после +7.`;
  return null;
}

function checkBirthDate(v: string): string | null {
  if (!v) return "Укажите дату рождения: день, месяц и год.";
  const age = ageFrom(v);
  if (age === null) return "Такой даты нет — проверьте день и месяц.";
  if (new Date(v) > new Date()) return "Дата рождения не может быть в будущем.";
  if (age < 6) return "Регистрация — с 6 лет. Проверьте год рождения.";
  if (age > 100) return "Проверьте год рождения.";
  return null;
}

/** Тексты для неотмеченных обязательных флажков. */
const CHECKBOX: Record<string, string> = {
  consentPd: "Отметьте согласие на обработку данных — без него аккаунт не создать.",
  consentAi: "Отметьте согласие на AI-проверку — без него не работает разбор Writing и Speaking.",
  consentParent: "До 18 лет нужно согласие родителя: отметьте флажок.",
  consentSchool: "Подтвердите, что школа соберёт согласия учеников.",
};

type El = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function methodOf(form: HTMLFormElement) {
  return (
    form.querySelector<HTMLInputElement>('[name="method"]:checked') ??
    form.querySelector<HTMLInputElement>('input[type="hidden"][name="method"]')
  )?.value;
}

/** Ошибка поля, null — всё хорошо, undefined — это поле здесь не проверяется. */
export function checkElement(el: El, form: HTMLFormElement): string | null | undefined {
  if (el.disabled) return undefined;
  const v = el.value;

  if (el instanceof HTMLInputElement && el.type === "checkbox") {
    return CHECKBOX[el.name] ? (el.checked ? null : CHECKBOX[el.name]) : undefined;
  }

  switch (el.name) {
    case "name": {
      const s = v.trim();
      if (!s) return "Укажите имя.";
      if (s.length < 2) return "Имя — минимум 2 буквы.";
      if (s.length > 80) return "Слишком длинное имя — до 80 символов.";
      if (/\d/.test(s)) return "В имени не должно быть цифр.";
      return null;
    }
    case "schoolName":
      if (v.trim().length < 2) return "Укажите название школы — минимум 2 символа.";
      return v.trim().length > 80 ? "Слишком длинное название — до 80 символов." : null;
    case "city":
      if (v.trim().length < 2) return "Укажите город, например Астана.";
      return v.trim().length > 60 ? "Слишком длинное название города." : null;
    case "slug":
      return slugFormatError(v.trim().toLowerCase());
    case "birthDate":
      return checkBirthDate(v);
    case "email":
      return checkEmail(v);
    case "password":
      if (el.getAttribute("autocomplete") === "new-password") return checkNewPassword(v);
      return v ? null : "Введите пароль.";
    case "phone":
      return checkPhone(v, "self");
    case "parentPhone": {
      const e = checkPhone(v, "parent");
      if (e) return e;
      const own = form.querySelector<HTMLInputElement>('[name="phone"]');
      if (methodOf(form) === "phone" && own && localDigits(own.value) === localDigits(v)) {
        return "Это ваш номер. Укажите телефон родителя или законного представителя.";
      }
      return null;
    }
    case "code": {
      // Скрытое поле — код ещё не запрашивали, об этом скажет checkForm у телефона.
      if (methodOf(form) !== "phone" || (el instanceof HTMLInputElement && el.type === "hidden")) return undefined;
      const d = v.replace(/\s/g, "");
      if (!d) return "Введите код из SMS — 6 цифр.";
      if (!/^\d+$/.test(d)) return "В коде только цифры.";
      return d.length === 6 ? null : `Код — 6 цифр, сейчас ${d.length}.`;
    }
    default:
      return undefined;
  }
}

/** Подпись поля для сводки «Проверьте: Имя, Почта». */
export function fieldLabel(form: HTMLFormElement, name: string): string {
  const el = form.querySelector<HTMLElement>(`[name="${name}"]`);
  if (el instanceof HTMLInputElement && el.type === "checkbox") return "согласие";
  const label = (el?.id ? form.querySelector(`label[for="${el.id}"]`) : null) ?? el?.closest("label");
  const text = label?.firstChild?.textContent?.replace("*", "").trim();
  if (!text) return name;
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

/** Проверка всей формы перед отправкой: ошибки в порядке полей на экране. */
export function checkForm(form: HTMLFormElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const el of Array.from(form.elements) as El[]) {
    if (!("name" in el) || !el.name || out[el.name]) continue;
    const e = checkElement(el, form);
    if (e) out[el.name] = e;
  }
  const code = form.querySelector<HTMLInputElement>('[name="code"]');
  if (methodOf(form) === "phone" && code?.type === "hidden" && !out.phone) {
    out.phone = "Нажмите «Получить код» и введите код из SMS.";
  }
  return out;
}
