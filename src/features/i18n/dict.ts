import type { Lang } from "@/lib/db/schema";
import { TRADEMARK_NOTE } from "@/config/platform";

/**
 * Словарь ru/kk для разборов, отчётов и сообщений. Без библиотек: обычные
 * объекты, kk обязан повторять форму ru (тип Dict), иначе tsc не пропустит.
 *
 * ⚠ Казахский текст написан аккуратно, но его должен вычитать носитель языка
 * до показа ученикам. Все казахские строки платформы — здесь, в demo.ts
 * (демо-разбор) и в engine.ts (ответ на пустую запись).
 *
 * Термины экзамена (Writing, Speaking, Task 1, Band) не переводим — так их
 * называют и в казахских учебных центрах.
 */

export type { Lang };
export const LANGS: readonly Lang[] = ["ru", "kk"] as const;
export const DEFAULT_LANG: Lang = "ru";
export const isLang = (v: unknown): v is Lang => v === "ru" || v === "kk";

/** Самоназвание языка — для переключателя. */
export const LANG_NAME: Record<Lang, string> = { ru: "Русский", kk: "Қазақша" };
/** Код для <html lang> и PDF. */
export const LANG_TAG: Record<Lang, string> = { ru: "ru", kk: "kk" };
/** Локаль Intl для дат. */
export const LANG_LOCALE: Record<Lang, string> = { ru: "ru-RU", kk: "kk-KZ" };

const ru = {
  /** Полные названия критериев (бланк IELTS) — экран разбора и PDF. */
  criterion: {
    TA: "Task Achievement · выполнение задания",
    TR: "Task Response · ответ на вопрос",
    CC: "Coherence & Cohesion · связность",
    LR: "Lexical Resource · лексика",
    GRA: "Grammatical Range & Accuracy · грамматика",
    FC: "Fluency & Coherence · беглость",
    P: "Pronunciation · произношение",
  } as Record<string, string>,
  /** Короткие подписи (ячейки, таблицы). */
  criterionShort: {
    TA: "TA · выполнение задания",
    TR: "TR · ответ на вопрос",
    CC: "CC · связность",
    LR: "LR · лексика",
    GRA: "GRA · грамматика",
    FC: "FC · беглость",
    P: "P · произношение",
  } as Record<string, string>,

  feedback: {
    overall: "Общий",
    strengths: "Получилось",
    improvements: "Что улучшить",
    comments: "Комментарии к тексту",
    transcript: "Расшифровка речи",
    estimated: "Баллы — оценочные.",
    publishedAt: (date: string) => `Опубликовано ${date}.`,
    writtenIn: { ru: "Разбор на русском", kk: "Разбор на казахском" } as Record<Lang, string>,
  },

  pdf: {
    generated: (date: string) => `сформировано ${date}`,
    trademark: TRADEMARK_NOTE,
    ofTotal: (a: number | string, b: number | string) => `${a} из ${b}`,
    total: "Итого",
    attempt: {
      docTitle: (test: string) => `${test} — отчёт`,
      title: "Отчёт о пробном экзамене",
      demoTest: "(демо-тест)",
      scores: "Баллы по разделам",
      noScores: "Баллы ещё не подсчитаны.",
      notGraded: "Проверка Writing и Speaking ещё не завершена — итог появится после публикации оценок.",
      scaled: (section: string, scaled: number, max: number) => `${section}: ≈ ${scaled} из ${max} при пересчёте к полному тесту · оценочно.`,
      estimate: "Все баллы оценочные: это пробный экзамен, а не официальный результат.",
      byType: "Ответы по типам заданий",
      byTypeHead: ["Раздел", "Тип задания / навык", "Верно", "%"],
      rubric: "Writing и Speaking: разбор по критериям",
      draft: "черновик — ученик пока не видит",
      aiEstimate: "оценочный балл (AI)",
      byTeacher: "проверено преподавателем",
      criteriaHead: ["Критерий", "Балл"],
      transcript: "Расшифровка ответа",
      strengths: "Сильные стороны",
      improvements: "Что улучшить",
      comments: "Замечания к тексту",
    },
    monthly: {
      title: (month: string, year: number) => `Отчёт за ${month} ${year}`,
      attendance: "Посещаемость",
      attended: "посещено уроков",
      rate: "посещаемость",
      absent: "пропуски",
      late: "опоздания",
      excused: "уважительные",
      noAttendance: "В этом месяце отметок посещаемости нет.",
      homework: "Домашние задания",
      assigned: "задано",
      submitted: "сдано",
      onTime: "в срок",
      noHomework: "В этом месяце заданий со сроком не было.",
      grades: "Оценки преподавателя",
      gradesHead: ["Дата", "Работа", "Критерии", "Итог"],
      noGrades: "Опубликованных оценок за месяц нет.",
      mocks: "Пробные экзамены",
      mocksHead: ["Дата", "Тест", "Баллы"],
      notFinished: "не завершён",
      checking: "проверяется",
      noMocks: "В этом месяце пробных экзаменов не было.",
      legend:
        "Критерии: TA/TR — выполнение задания, CC — связность, LR — лексика, GRA — грамматика, FC — беглость, P — произношение. Баллы пробных тестов оценочные.",
    },
    months: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
  },

  /** Типы вопросов пробника (таблица «Ответы по типам заданий»). */
  questionType: {
    single_choice: "Выбор одного ответа",
    multi_choice: "Выбор нескольких ответов",
    true_false_ng: "True / False / Not Given",
    yes_no_ng: "Yes / No / Not Given",
    gap_fill: "Заполнение пропусков",
    matching: "Соотнесение",
    numeric: "Числовой ответ",
    match_pairs: "Установление соответствия",
  } as Record<string, string>,

  switcher: {
    label: "Язык разборов и отчётов",
    hint: "AI-разбор, PDF-отчёты и объяснения к заданиям",
    saved: "Сохранено",
  },
};

export type Dict = typeof ru;

const kk: Dict = {
  criterion: {
    TA: "Task Achievement · тапсырманың орындалуы",
    TR: "Task Response · сұраққа жауап",
    CC: "Coherence & Cohesion · байланыстылық",
    LR: "Lexical Resource · сөздік қор",
    GRA: "Grammatical Range & Accuracy · грамматика",
    FC: "Fluency & Coherence · еркін сөйлеу",
    P: "Pronunciation · айтылым",
  },
  criterionShort: {
    TA: "TA · тапсырманың орындалуы",
    TR: "TR · сұраққа жауап",
    CC: "CC · байланыстылық",
    LR: "LR · сөздік қор",
    GRA: "GRA · грамматика",
    FC: "FC · еркін сөйлеу",
    P: "P · айтылым",
  },

  feedback: {
    overall: "Жалпы",
    strengths: "Жақсы шыққаны",
    improvements: "Нені жақсарту керек",
    comments: "Мәтінге түсініктемелер",
    transcript: "Сөйлеу транскрипциясы",
    estimated: "Балдар — болжамды.",
    publishedAt: (date: string) => `Жарияланды: ${date}.`,
    writtenIn: { ru: "Талдау орыс тілінде", kk: "Талдау қазақ тілінде" },
  },

  pdf: {
    generated: (date: string) => `жасалған күні: ${date}`,
    trademark:
      "IELTS® — British Council, IDP және Cambridge University Press & Assessment компанияларының тауар белгісі. SAT® — College Board тауар белгісі. Платформа олармен байланысты емес және олардың мақұлдауын алмаған. Сынақ тесттерінің балдары болжамды.",
    ofTotal: (a: number | string, b: number | string) => `${a} / ${b}`,
    total: "Барлығы",
    attempt: {
      docTitle: (test: string) => `${test} — есеп`,
      title: "Сынақ емтиханы бойынша есеп",
      demoTest: "(демо-тест)",
      scores: "Бөлімдер бойынша балдар",
      noScores: "Балдар әлі есептелген жоқ.",
      notGraded: "Writing пен Speaking тексерісі әлі аяқталған жоқ — қорытынды балл бағалар жарияланғаннан кейін шығады.",
      scaled: (section: string, scaled: number, max: number) => `${section}: толық тестке шаққанда ≈ ${scaled} / ${max} · болжамды.`,
      estimate: "Барлық балл болжамды: бұл — сынақ емтиханы, ресми нәтиже емес.",
      byType: "Тапсырма түрлері бойынша жауаптар",
      byTypeHead: ["Бөлім", "Тапсырма түрі / дағды", "Дұрыс", "%"],
      rubric: "Writing пен Speaking: критерийлер бойынша талдау",
      draft: "жоба — оқушы әлі көрмейді",
      aiEstimate: "болжамды балл (AI)",
      byTeacher: "мұғалім тексерген",
      criteriaHead: ["Критерий", "Балл"],
      transcript: "Жауаптың транскрипциясы",
      strengths: "Күшті жақтары",
      improvements: "Нені жақсарту керек",
      comments: "Мәтінге ескертулер",
    },
    monthly: {
      title: (month: string, year: number) => `${year} жылғы ${month} айының есебі`,
      attendance: "Сабаққа қатысу",
      attended: "қатысқан сабақ",
      rate: "қатысу үлесі",
      absent: "келмеген",
      late: "кешіккен",
      excused: "дәлелді себеппен",
      noAttendance: "Бұл айда сабаққа қатысу белгіленбеген.",
      homework: "Үй тапсырмалары",
      assigned: "берілді",
      submitted: "тапсырылды",
      onTime: "уақытында",
      noHomework: "Бұл айда мерзімі бар тапсырма болған жоқ.",
      grades: "Мұғалімнің бағалары",
      gradesHead: ["Күні", "Жұмыс", "Критерийлер", "Қорытынды"],
      noGrades: "Бұл айда жарияланған баға жоқ.",
      mocks: "Сынақ емтихандары",
      mocksHead: ["Күні", "Тест", "Балдар"],
      notFinished: "аяқталмаған",
      checking: "тексерілуде",
      noMocks: "Бұл айда сынақ емтиханы болған жоқ.",
      legend:
        "Критерийлер: TA/TR — тапсырманың орындалуы, CC — байланыстылық, LR — сөздік қор, GRA — грамматика, FC — еркін сөйлеу, P — айтылым. Сынақ тесттерінің балдары болжамды.",
    },
    months: ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"],
  },

  questionType: {
    single_choice: "Бір жауапты таңдау",
    multi_choice: "Бірнеше жауапты таңдау",
    true_false_ng: "True / False / Not Given",
    yes_no_ng: "Yes / No / Not Given",
    gap_fill: "Бос орындарды толтыру",
    matching: "Сәйкестендіру",
    numeric: "Сандық жауап",
    match_pairs: "Сәйкестікті анықтау",
  },

  switcher: {
    label: "Талдау мен есеп тілі",
    hint: "AI талдауы, PDF есептер және тапсырмалардың түсіндірмесі",
    saved: "Сақталды",
  },
};

const DICTS: Record<Lang, Dict> = { ru, kk };

/** Словарь языка. Неизвестный язык → русский. */
export function dict(lang: Lang | null | undefined): Dict {
  return DICTS[isLang(lang) ? lang : DEFAULT_LANG];
}

/** Подпись критерия: полная или короткая; неизвестный ключ — как есть. */
export function criterionLabel(lang: Lang, key: string, short = false) {
  const d = dict(lang);
  return (short ? d.criterionShort : d.criterion)[key] ?? key;
}

/** Дата «26 ноября 2026» / «2026 ж. 26 қараша» по времени Казахстана. */
export function formatDate(lang: Lang, d: Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return d ? new Intl.DateTimeFormat(LANG_LOCALE[lang], { ...opts, timeZone: "Asia/Almaty" }).format(d) : "—";
}

/** Объяснение к заданию на языке ученика: казахское, если оно есть, иначе исходное. */
export function explanationFor(explain: { explanation?: string; explanationKk?: string } | undefined, lang: Lang) {
  if (!explain) return undefined;
  return lang === "kk" && explain.explanationKk ? explain.explanationKk : explain.explanation;
}
