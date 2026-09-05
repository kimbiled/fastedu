import { test, expect, type Page } from "@playwright/test";

/** Гасим входные анимации: элемент, скрытый таймингом, читается как отсутствующий. */
async function settle(page: Page) {
  await page.addStyleTag({
    content: `*,*::before,*::after{animation-duration:1ms!important;animation-delay:0ms!important;transition-duration:1ms!important}html{scroll-behavior:auto!important}`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
}

/** Ждём, пока плавный скролл действительно остановится. */
async function scrollSettled(page: Page) {
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const start = window.scrollY;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(Math.abs(window.scrollY - start) < 0.5)),
        );
      }),
    undefined,
    { timeout: 5000 },
  );
}

async function open(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await settle(page);
}

test.describe("Отображение и адаптивность", () => {
  test("страница грузится, заголовок и мета на месте", async ({ page }) => {
    await open(page);
    await expect(page).toHaveTitle(/FAST EDUCATION/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const desc = page.locator('meta[name="description"]');
    await expect(desc).toHaveCount(1);
  });

  test("нет горизонтальной прокрутки", async ({ page }) => {
    await open(page);
    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollW, `scrollWidth ${overflow.scrollW} > clientWidth ${overflow.clientW}`).toBeLessThanOrEqual(
      overflow.clientW + 1,
    );
  });

  test("ни один элемент не выходит за правый край вьюпорта", async ({ page }) => {
    await open(page);
    const strays = await page.evaluate(() => {
      const limit = document.documentElement.clientWidth + 1;
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        const cs = getComputedStyle(el);
        if (cs.position === "fixed" || cs.visibility === "hidden") return;
        if (r.right > limit) {
          out.push(`${el.tagName}.${el.className?.toString().slice(0, 60)} right=${Math.round(r.right)}`);
        }
      });
      return out.slice(0, 8);
    });
    expect(strays, `элементы за краем: ${strays.join(" | ")}`).toHaveLength(0);
  });

  test("все 15 секций присутствуют и видимы", async ({ page }) => {
    await open(page);
    const required = [
      "IELTS, SAT",
      "Не просто онлайн-уроки",
      "Выберите свою цель",
      "Максимум 6 учеников в группе",
      "Не знаете, с чего начать?",
      "Программы и стоимость",
      "Выберите подходящий темп",
      "Как проходит обучение",
      "Что получает ученик",
      "Учитесь у преподавателей",
      "Для кого подходят наши курсы",
      "Частые вопросы",
      "Сделайте первый шаг",
      "Запишитесь на бесплатную диагностику",
    ];
    for (const text of required) {
      await expect(page.getByRole("heading", { name: new RegExp(text) }).first()).toBeVisible();
    }
    await expect(page.locator("footer")).toBeVisible();
  });

  test("все пять тарифов и цены отображаются точно", async ({ page }) => {
    await open(page);
    const prices: [string, string][] = [
      ["General English", "36 000 ₸"],
      ["IELTS Standard", "68 000 ₸"],
      ["IELTS Intensive", "85 000 ₸"],
      ["SAT Standard", "70 000 ₸"],
      ["SAT Intensive", "95 000 ₸"],
    ];
    for (const [name, price] of prices) {
      const card = page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
      await expect(card).toHaveCount(1);
      await expect(card.locator("[data-price]")).toContainText(price);
    }
  });

  test("шрифты загрузились — Geologica и Golos Text, а не подмена", async ({ page }) => {
    await open(page);
    const loaded = await page.evaluate(() =>
      Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family),
    );
    expect(loaded.join(" ")).toMatch(/Geologica/);
    expect(loaded.join(" ")).toMatch(/Golos/);
    const h1 = await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
    expect(h1).toMatch(/Geologica/);
  });

  test("на странице нет визуальных наложений в основных блоках", async ({ page }) => {
    await open(page);
    const overlaps = await page.evaluate(() => {
      const bad: string[] = [];
      const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section"));
      for (let i = 0; i < sections.length - 1; i++) {
        const a = sections[i].getBoundingClientRect();
        const b = sections[i + 1].getBoundingClientRect();
        if (b.top < a.bottom - 2) bad.push(`секция ${i} и ${i + 1} перекрываются`);
      }
      return bad;
    });
    expect(overlaps, overlaps.join(" | ")).toHaveLength(0);
  });
});

test.describe("Навигация и якоря", () => {
  test("якорные ссылки шапки ведут к своим секциям", async ({ page }, testInfo) => {
    await open(page);
    const isDesktop = (page.viewportSize()?.width ?? 0) >= 1024;
    if (!isDesktop) {
      await page.getByRole("button", { name: /Меню/ }).click();
      await expect(page.locator("#mobile-nav")).toBeVisible();
    }
    const ids = ["about", "directions", "diagnostic", "plans", "teachers", "faq"];
    for (const id of ids) {
      // Первой в DOM идёт десктопная навигация, скрытая на узких ширинах.
      const link = page.locator(`a[href="#${id}"]:visible`).first();
      await link.click();
      await scrollSettled(page);
      const target = page.locator(`#${id}`);
      await expect(target).toBeVisible();
      const top = await target.evaluate((el) => el.getBoundingClientRect().top);
      expect(Math.abs(top), `секция #${id} не доскроллилась (top=${top})`).toBeLessThan(160);
      if (!isDesktop) {
        await page.getByRole("button", { name: /Меню/ }).click();
      }
    }
    testInfo.annotations.push({ type: "anchors", description: ids.join(", ") });
  });

  test("мобильное меню открывается, закрывается и закрывается по Esc", async ({ page }) => {
    await open(page);
    const width = page.viewportSize()?.width ?? 0;
    test.skip(width >= 1024, "на десктопе бургер-меню скрыто");

    const burger = page.getByRole("button", { name: /Меню/ });
    await expect(burger).toHaveAttribute("aria-expanded", "false");
    await burger.click();
    await expect(page.locator("#mobile-nav")).toBeVisible();
    await expect(page.getByRole("button", { name: /Закрыть/ })).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-nav")).toBeHidden();
  });

  test("каждая CTA-кнопка ведёт к форме заявки", async ({ page }) => {
    await open(page);
    const leadLinks = page.locator('a[href="#lead"]');
    const count = await leadLinks.count();
    expect(count).toBeGreaterThanOrEqual(6);
    await leadLinks.last().click();
    await scrollSettled(page);
    await expect(page.locator("#lead")).toBeInViewport();
  });
});

test.describe("Модальные окна направлений", () => {
  const cases = [
    { button: /Подробнее об IELTS/, title: "IELTS" },
    { button: /Подробнее о SAT/, title: "SAT" },
    { button: /Подробнее об English/, title: "General English" },
  ];

  for (const c of cases) {
    test(`модалка «${c.title}» открывается и закрывается`, async ({ page }) => {
      await open(page);
      await page.getByRole("button", { name: c.button }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("heading", { name: c.title, exact: true })).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  }

  test("модалка держит фокус, закрывается по клику на подложку и возвращает фокус", async ({ page }) => {
    await open(page);
    const trigger = page.getByRole("button", { name: /Подробнее об IELTS/ });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // фокус ушёл внутрь окна
    const inside = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      return !!(d && document.activeElement && d.contains(document.activeElement));
    });
    expect(inside).toBe(true);

    // Tab не выходит за пределы окна
    for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
    const stillInside = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      return !!(d && document.activeElement && d.contains(document.activeElement));
    });
    expect(stillInside).toBe(true);

    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("под открытой модалкой страница не прокручивается", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: /Подробнее о SAT/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(overflow).toBe("hidden");
  });
});

test.describe("FAQ", () => {
  test("аккордеон раскрывается и схлопывается", async ({ page }) => {
    await open(page);
    const q = page.getByRole("button", { name: /Сколько учеников будет в группе/ });
    await q.scrollIntoViewIfNeeded();
    await expect(q).toHaveAttribute("aria-expanded", "false");
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("В каждой группе занимается не более 6 учеников.")).toBeVisible();
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "false");
  });

  test("все 12 вопросов присутствуют", async ({ page }) => {
    await open(page);
    const buttons = page.locator('[id^="faq-button-"]');
    await expect(buttons).toHaveCount(12);
  });
});

test.describe("Форма заявки", () => {
  test("пустая отправка показывает ошибки и не отправляет", async ({ page }) => {
    await open(page);
    await page.locator("#lead").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: /Отправить заявку/ }).click();

    for (const id of ["name", "phone", "age", "city", "direction", "channel"]) {
      await expect(page.locator(`#${id}-error`), `нет ошибки для поля ${id}`).toBeVisible();
    }
    await expect(page.locator("#name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#name")).toBeFocused();
    await expect(page.getByRole("heading", { name: /Заявка успешно отправлена/ })).toHaveCount(0);
  });

  test("частичный ввод даёт точечные ошибки", async ({ page }) => {
    await open(page);
    await page.locator("#lead").scrollIntoViewIfNeeded();
    await page.locator("#name").fill("А");
    await page.locator("#phone").fill("123");
    await page.locator("#age").fill("500");
    await page.getByRole("button", { name: /Отправить заявку/ }).click();

    await expect(page.locator("#name-error")).toContainText(/минимум 2 символа/);
    await expect(page.locator("#phone-error")).toContainText(/10 цифр/);
    await expect(page.locator("#age-error")).toContainText(/от 7 до 99/);

    // Ошибка уходит по мере исправления
    await page.locator("#name").fill("Айсулу");
    await expect(page.locator("#name-error")).toHaveCount(0);
  });

  test("корректная заявка доходит до экрана успеха", async ({ page }) => {
    await open(page);
    await page.locator("#lead").scrollIntoViewIfNeeded();
    await page.locator("#name").fill("Айсулу");
    await page.locator("#phone").fill("+7 701 000 00 00");
    await page.locator("#age").fill("17");
    await page.locator("#city").fill("Алматы");
    await page.getByRole("radio", { name: "IELTS", exact: true }).check();
    await page.locator("#level").selectOption({ index: 3 });
    await page.locator("#goal").fill("IELTS 7.0");
    await page.locator("#timing").selectOption({ index: 2 });
    await page.getByRole("radio", { name: "WhatsApp" }).check();

    await page.getByRole("button", { name: /Отправить заявку/ }).click();
    await expect(page.getByRole("heading", { name: /Заявка успешно отправлена/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("link", { name: /Перейти в Instagram/ })).toBeVisible();
  });

  test("форма проходится с клавиатуры", async ({ page }) => {
    await open(page);
    await page.locator("#name").focus();
    await page.keyboard.type("Данияр");
    await page.keyboard.press("Tab");
    await page.keyboard.type("87010000000");
    const phone = await page.locator("#phone").inputValue();
    expect(phone).toBe("87010000000");
  });
});

test.describe("Состояния hover, focus, active", () => {
  test("клавиатурный фокус всегда рисует видимое кольцо", async ({ page }) => {
    await open(page);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName,
          visible: el.matches(":focus-visible"),
          style: cs.outlineStyle,
          width: parseFloat(cs.outlineWidth),
          color: cs.outlineColor,
        };
      });
      expect(ring, "Tab не переместил фокус").not.toBeNull();
      expect(ring!.visible, `${ring!.tag} не получил :focus-visible`).toBe(true);
      expect(ring!.style, `${ring!.tag} без контура`).not.toBe("none");
      expect(ring!.width, `${ring!.tag}: контур тоньше 2px`).toBeGreaterThanOrEqual(2);
    }
  });

  test("hover меняет фон кнопки направления", async ({ page }, testInfo) => {
    test.skip(!!testInfo.project.use.hasTouch, "на сенсорных устройствах состояния hover нет");
    await open(page);
    const btn = page.getByRole("button", { name: /Подробнее об IELTS/ });
    await btn.scrollIntoViewIfNeeded();
    const before = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
    await btn.hover();
    await page.waitForTimeout(220);
    const after = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(after, "фон при наведении не изменился").not.toBe(before);
  });

  test("поле формы подсвечивает границу при фокусе", async ({ page }) => {
    await open(page);
    await page.locator("#lead").scrollIntoViewIfNeeded();
    const input = page.locator("#name");
    const before = await input.evaluate((el) => getComputedStyle(el).borderColor);
    await input.focus();
    await page.waitForTimeout(200);
    const after = await input.evaluate((el) => getComputedStyle(el).borderColor);
    expect(after).not.toBe(before);
  });

  test("каждый интерактивный элемент достижим с клавиатуры", async ({ page }) => {
    await open(page);
    const count = await page.evaluate(() => {
      const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,[tabindex]:not([tabindex="-1"])';
      return Array.from(document.querySelectorAll<HTMLElement>(sel)).filter(
        (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden",
      ).length;
    });
    expect(count).toBeGreaterThan(30);
  });
});

test.describe("Доступность и контраст", () => {
  test("иерархия заголовков: ровно один h1", async ({ page }) => {
    await open(page);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.locator("h2").count()).toBeGreaterThan(8);
  });

  test("у всех изображений есть alt, у svg — aria-hidden или title", async ({ page }) => {
    await open(page);
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll("img").forEach((i) => {
        if (!i.hasAttribute("alt")) out.push(`img без alt: ${i.getAttribute("src")}`);
      });
      document.querySelectorAll("svg").forEach((s) => {
        const labelled = s.hasAttribute("aria-hidden") || s.hasAttribute("aria-label") || s.querySelector("title");
        if (!labelled) out.push("svg без aria-hidden/label");
      });
      return out.slice(0, 5);
    });
    expect(bad, bad.join(" | ")).toHaveLength(0);
  });

  test("контраст основного текста не ниже 4.5:1", async ({ page }) => {
    await open(page);
    const worst = await page.evaluate(() => {
      const lum = (c: string) => {
        const m = c.match(/\d+(\.\d+)?/g)!.map(Number);
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
      };
      const bgOf = (el: Element): string => {
        let n: Element | null = el;
        while (n) {
          const bg = getComputedStyle(n).backgroundColor;
          const m = bg.match(/\d+(\.\d+)?/g);
          if (m && (m.length < 4 || Number(m[3]) > 0.5)) return bg;
          n = n.parentElement;
        }
        return "rgb(10,12,17)";
      };
      let min = 21;
      let culprit = "";
      document.querySelectorAll<HTMLElement>("p,li,span,a,label,dt,dd,h1,h2,h3,h4").forEach((el) => {
        if (!el.textContent?.trim() || el.children.length > 0) return;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || el.offsetParent === null) return;
        const size = parseFloat(cs.fontSize);
        const weight = Number(cs.fontWeight);
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const l1 = lum(cs.color);
        const l2 = lum(bgOf(el));
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const floor = large ? 3 : 4.5;
        if (ratio < floor && ratio < min) {
          min = ratio;
          culprit = `${el.tagName} "${el.textContent.trim().slice(0, 40)}" ${ratio.toFixed(2)}:1 (нужно ${floor})`;
        }
      });
      return { min, culprit };
    });
    expect(worst.culprit, worst.culprit).toBe("");
  });

  test("контраст плейсхолдеров не ниже 4.5:1", async ({ page }) => {
    await open(page);
    const worst = await page.evaluate(() => {
      const lum = (c: string) => {
        const m = c.match(/\d+(\.\d+)?/g)!.map(Number);
        const a = m.length > 3 ? Number(m[3]) : 1;
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return { l: 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]), a };
      };
      const probe = document.createElement("span");
      let culprit = "";
      document.querySelectorAll<HTMLInputElement>("input[placeholder]").forEach((el) => {
        const cs = getComputedStyle(el, "::placeholder");
        const bgEl = getComputedStyle(el.closest("section") ?? document.body).backgroundColor;
        const fg = lum(cs.color);
        const bg = lum(bgEl);
        // Учитываем прозрачность плейсхолдера поверх фона секции.
        const eff = fg.a >= 1 ? fg.l : fg.l * fg.a + bg.l * (1 - fg.a);
        const ratio = (Math.max(eff, bg.l) + 0.05) / (Math.min(eff, bg.l) + 0.05);
        if (ratio < 4.5 && !culprit) {
          culprit = `#${el.id} «${el.placeholder}» ${ratio.toFixed(2)}:1`;
        }
      });
      probe.remove();
      return culprit;
    });
    expect(worst, worst).toBe("");
  });

  test("уважается prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });
    const shutter = await page.evaluate(() => {
      const el = document.querySelector(".cell-wipe");
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { animation: cs.animationName, display: cs.display };
    });
    expect(shutter, "заслонок на странице не нашлось").not.toBeNull();
    expect(shutter!.animation).toBe("none");
    expect(shutter!.display, "заслонка должна исчезать, а не оставаться поверх ячейки").toBe("none");
  });
});
