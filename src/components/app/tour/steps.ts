/**
 * Шаги онбординг-тура (docs/UX-AUDIT.md §6). Тексты — 1–2 коротких предложения.
 *
 * target — значение атрибута data-tour у элемента (`[data-tour~="…"]`). Если задан
 * список, берётся первый видимый: так шаг про пункт меню указывает на шапку
 * на десктопе и на нижнюю панель вкладок на телефоне (там часть пунктов — в «Ещё»).
 * Если ни одного элемента нет на экране (пустая школа, другой раздел) — шаг пропускается.
 *
 * path — страница шага относительно корня поверхности («/groups» в кабинете).
 * Тур сам перейдёт туда и подождёт элемент.
 * follow — «Далее» нажимает на подсвеченную ссылку (шаг приглашает к клику),
 * клик по самому элементу тоже ведёт дальше.
 */

export type Role = "owner" | "admin" | "teacher" | "student" | "parent";

export type TourStep = {
  target: string | string[];
  title: string;
  body: string;
  path?: string;
  follow?: boolean;
  /**
   * Селектор для el.closest(): метка data-tour стоит на элементе внутри
   * (Panel и Stat не пробрасывают атрибуты), а подсветить нужно всю ячейку.
   */
  closest?: string;
};

export type TourDef = {
  /** Ключ в user_state: tour:<поверхность> */
  key: string;
  label: string;
  steps: TourStep[];
};

const OWNER: TourStep[] = [
  {
    target: "nav-groups",
    title: "Группы и расписание",
    body: "Создайте группу, задайте дни и время — уроки появятся сами.",
  },
  {
    path: "/groups",
    target: "group-create",
    title: "Первая группа",
    body: "Название, программа и преподаватель. Остальное можно поменять позже.",
  },
  {
    path: "/people",
    target: ["invite-create", "nav-people"],
    title: "Приглашения",
    body: "Одна ссылка на роль. Отправьте её в WhatsApp — человек зарегистрируется сам и сразу попадёт в группу.",
  },
  {
    path: "/",
    target: "stat-review",
    closest: "div",
    title: "AI-черновики",
    body: "AI проверяет работу первым. Ученик видит оценку только после того, как её опубликует преподаватель.",
  },
  {
    target: ["nav-reports", "nav-more"],
    title: "Отчёт родителям",
    body: "Месячный отчёт по каждому ученику: посещаемость, домашка, баллы.",
  },
];

const TEACHER: TourStep[] = [
  {
    // Панель «Сегодня»: метка на пустом состоянии или на ссылке «План» первого урока.
    target: ["today-lesson", "lesson-plan"],
    closest: "section",
    title: "Ваши уроки",
    body: "Здесь урок, ссылка на него и план.",
  },
  {
    target: "attendance-mark",
    title: "Посещаемость",
    body: "Одно нажатие на ученика или «Все были». Родитель увидит отметку сразу.",
  },
  {
    target: "lesson-plan",
    title: "План урока",
    body: "Напишите сами или соберите с AI, потом отредактируйте.",
  },
  {
    target: "nav-review",
    title: "Очередь работ",
    body: "Проверьте баллы и комментарии AI, поправьте и опубликуйте.",
  },
  {
    target: ["assignment-new", "nav-groups"],
    title: "Домашка",
    body: "Задания создаются в группе, вкладка «Задания». Тип задания задаёт форму сдачи: эссе, запись голоса или файл.",
  },
];

const STUDENT: TourStep[] = [
  {
    target: "next-lesson",
    title: "Когда занятие",
    body: "Время ближайшего урока. Здесь появится ссылка на урок.",
  },
  {
    target: ["hw-list", "nav-homework"],
    closest: "section",
    title: "Задания и сроки",
    body: "Пишите прямо здесь — черновик сохраняется сам.",
  },
  {
    target: "nav-tests",
    title: "Пробный экзамен",
    body: "Полный тест или один раздел в формате экзамена, с разбором каждого вопроса.",
  },
  {
    target: "nav-progress",
    title: "Ваш рост",
    body: "Баллы по критериям и пробникам — видно, что подтянуть.",
  },
];

const PARENT: TourStep[] = [
  {
    target: "child-header",
    title: "Отчёт",
    body: "Посещаемость, домашка и оценки ребёнка за месяц.",
  },
  {
    target: "parent-attendance",
    title: "Ходит ли на уроки",
    body: "Сколько уроков ребёнок посетил за месяц и сколько пропустил.",
  },
  {
    target: "parent-feedback",
    title: "Оценки",
    body: "Только те, что преподаватель проверил и опубликовал.",
  },
];

export function cabinetTour(role: Role): TourDef {
  const steps = { owner: OWNER, admin: OWNER, teacher: TEACHER, student: STUDENT, parent: PARENT }[role];
  return { key: `tour:cabinet:${role}`, label: "Тур по кабинету", steps };
}

/** Каталог пробников: /mock на корне, /tests в кабинете школы. */
export function catalogTour(base: string): TourDef {
  return {
    key: "tour:mock",
    label: "Тур по пробным экзаменам",
    steps: [
      {
        path: base,
        target: "catalog-open",
        title: "Выберите тест",
        body: "Нажмите «Открыть»: внутри разделы, время и правила.",
        follow: true,
      },
      {
        target: "section-only",
        title: "Один раздел",
        body: "Не обязательно проходить все 3 часа — начните с одного раздела.",
      },
    ],
  };
}

/** Экран экзамена — при первом старте раздела. */
export const PLAYER_TOUR: TourDef = {
  key: "tour:mock:player",
  label: "Тур по экрану экзамена",
  steps: [
    {
      target: "timer",
      title: "Время идёт на сервере",
      body: "Закрыли вкладку — таймер продолжает идти.",
    },
    {
      target: "flag",
      title: "Вернуться позже",
      body: "Отметьте вопрос, если сомневаетесь. Отмеченные вопросы видны в навигаторе.",
    },
    {
      target: "navigator",
      title: "Навигатор",
      body: "Синяя заливка — есть ответ, толстая рамка — текущий вопрос, уголок — отмечен. Нажмите номер, чтобы перейти.",
    },
    {
      target: "finish",
      title: "Сдача",
      body: "Перед сдачей покажем, сколько вопросов без ответа и какие отмечены.",
    },
  ],
};
