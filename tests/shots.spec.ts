import { test, type Page } from "@playwright/test";
import fs from "node:fs";

const DIR = ".impeccable/review";

/** Входные анимации гасим: элемент, скрытый таймингом, читается как пропавший. */
async function ready(page: Page) {
  await page.addStyleTag({
    content: `*,*::before,*::after{animation-duration:1ms!important;animation-delay:0ms!important;transition-duration:1ms!important}html{scroll-behavior:auto!important}`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

async function shot(page: Page, name: string, full = true) {
  await page.screenshot({ path: `${DIR}/${name}.png`, fullPage: full, animations: "disabled" });
  const size = fs.statSync(`${DIR}/${name}.png`).size;
  if (size < 5000) throw new Error(`${name}.png подозрительно мал: ${size} байт`);
}

test.describe.configure({ mode: "serial" });

test("desktop 1440", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  await ready(page);
  await shot(page, "hero-desktop", false);
  await shot(page, "desktop");

  await page.locator("#plans").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await shot(page, "plans-desktop", false);

  await page.getByRole("button", { name: /Подробнее об IELTS/ }).click();
  await page.waitForTimeout(300);
  await shot(page, "modal-desktop", false);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);

  await page.locator("#lead").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /Отправить заявку/ }).click();
  await page.waitForTimeout(250);
  await page.locator("#lead").scrollIntoViewIfNeeded();
  await shot(page, "form-errors-desktop", false);
});

test("desktop: экран успеха", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  await ready(page);
  await page.locator("#lead").scrollIntoViewIfNeeded();
  await page.locator("#name").fill("Айсулу");
  await page.locator("#phone").fill("+7 701 000 00 00");
  await page.locator("#age").fill("17");
  await page.locator("#city").fill("Алматы");
  await page.getByRole("radio", { name: "IELTS", exact: true }).check();
  await page.getByRole("radio", { name: "WhatsApp" }).check();
  await page.getByRole("button", { name: /Отправить заявку/ }).click();
  await page.getByRole("heading", { name: /Заявка успешно отправлена/ }).waitFor();
  await page.waitForTimeout(300);
  await page.locator("#lead").scrollIntoViewIfNeeded();
  await shot(page, "success-desktop", false);
});

test("tablet 810", async ({ page }) => {
  await page.setViewportSize({ width: 810, height: 1080 });
  await page.goto("/", { waitUntil: "networkidle" });
  await ready(page);
  await shot(page, "hero-tablet", false);
  await shot(page, "tablet");
});

test("mobile 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  await ready(page);
  await shot(page, "hero-mobile", false);
  await shot(page, "mobile");

  await page.getByRole("button", { name: /Меню/ }).click();
  await page.waitForTimeout(250);
  await shot(page, "menu-mobile", false);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await page.getByRole("button", { name: /Подробнее о SAT/ }).click();
  await page.waitForTimeout(300);
  await shot(page, "modal-mobile", false);
});
