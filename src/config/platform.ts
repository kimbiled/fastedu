/**
 * Названия и домены платформы.
 *
 * ВАЖНО: у B2B-платформы должно быть своё нейтральное имя, отдельное от
 * FAST EDUCATION и без слов IELTS/SAT (товарные знаки). Пока имя не выбрано,
 * используется рабочее название — замените PLATFORM_NAME, когда утвердите бренд.
 */
export const PLATFORM_NAME = process.env.NEXT_PUBLIC_PLATFORM_NAME ?? "FAST Platform";
export const SCHOOL_BRAND = "FAST EDUCATION";

/** Корневой домен: example.kz или localhost:3000 в разработке. */
export const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";

/** Поддомены, которые нельзя занять школе. */
export const RESERVED_SLUGS = new Set([
  "www", "app", "api", "admin", "mail", "static", "cdn", "help", "docs", "blog",
  "status", "auth", "login", "signup", "s", "mock", "schools", "dashboard",
]);

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

/**
 * Вход и регистрация по SMS-коду. В разработке код печатается в консоль сервера;
 * в проде включается только с подключённым провайдером (src/lib/sms.ts) —
 * NEXT_PUBLIC_SMS_ENABLED=1. Пока выключено, формы предлагают только почту и пароль.
 */
export const SMS_ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SMS_ENABLED === "1";

export function schoolUrl(slug: string, path = "/") {
  const proto = ROOT_DOMAIN.startsWith("localhost") ? "http" : "https";
  return `${proto}://${slug}.${ROOT_DOMAIN}${path}`;
}

export function rootUrl(path = "/") {
  const proto = ROOT_DOMAIN.startsWith("localhost") ? "http" : "https";
  return `${proto}://${ROOT_DOMAIN}${path}`;
}

/** Версии текстов согласий. Меняете текст — меняйте версию.
 * draft-2 (2026-11-26): в cross_border_ai названы получатели (OpenAI, США; Anthropic, ElevenLabs) и разговор с AI-экзаменатором. */
export const CONSENT_VERSION = "2026-11-draft-2";

/** Дисклеймер о товарных знаках — показывать рядом с упоминанием IELTS/SAT. */
export const TRADEMARK_NOTE =
  "IELTS® — товарный знак British Council, IDP и Cambridge University Press & Assessment. SAT® — товарный знак College Board. Платформа не аффилирована с ними и не одобрена ими. Баллы пробных тестов — оценочные.";

/**
 * Комиссия платформы с продаж на витрине школы, % от суммы заказа.
 * Считается на сервере в момент оплаты и записывается в заказ (order.platformFeeKzt / schoolShareKzt).
 * TODO(founder): 20% — гипотеза для пилота, подтвердите в договоре со школами.
 */
export const PLATFORM_FEE_PCT = (() => {
  const v = Number(process.env.PLATFORM_FEE_PCT ?? 20);
  return Number.isFinite(v) && v >= 0 && v <= 100 ? v : 20;
})();
