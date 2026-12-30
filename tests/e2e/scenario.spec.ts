import { expect, test, devices, type Page } from "@playwright/test";
import sharp from "sharp";

const stamp = String(Date.now()).slice(-6);
const plate = `${stamp.slice(-3)}TST02`;

/** Любая ошибка в консоли (в том числе нарушение CSP) проваливает тест. */
function watch(page: Page, errors: string[]) {
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()}: ${m.text()}`); });
}

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Почта").fill("owner@demo.autoreport.local");
  await page.getByLabel("Пароль").fill("demo1234");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("полный сценарий: от клиента до выполненного ремонта", async ({ page, browser }, testInfo) => {
  const errors: string[] = [];
  watch(page, errors);
  const shot = (p: Page, name: string) => p.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });

  await test.step("1. Открыть кабинет", async () => {
    await login(page);
    await expect(page.getByRole("heading", { name: "Главная" })).toBeVisible();
  });

  await test.step("2. Добавить клиента", async () => {
    await page.goto("/customers/new");
    await page.getByRole("button", { name: "Добавить клиента" }).click();
    await expect(page.getByText("Укажите имя клиента")).toBeVisible();
    await page.getByLabel("Имя").fill(`Проверочный Клиент ${stamp}`);
    await page.getByLabel("Телефон").fill("8 700 111-22-33");
    await page.getByRole("button", { name: "Добавить клиента" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(stamp);
    await expect(page.getByText("+7 700 111-22-33")).toBeVisible();
  });

  await test.step("3. Добавить автомобиль", async () => {
    await page.getByRole("link", { name: "Добавить автомобиль" }).click();
    await page.getByLabel("Марка").fill("Toyota");
    await page.getByLabel("Модель").fill("Corolla");
    await page.getByLabel("Госномер").fill(plate);
    await page.getByLabel("Год выпуска").fill("2018");
    await page.getByRole("button", { name: "Добавить автомобиль" }).click();
    // Ошибка не должна стирать уже введённое
    await expect(page.getByText("Укажите пробег").first()).toBeVisible();
    await expect(page.getByLabel("Марка")).toHaveValue("Toyota");
    await page.getByLabel("Пробег, км").fill("90 000");
    await page.getByRole("button", { name: "Добавить автомобиль" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Toyota Corolla");
  });

  const vehicleUrl = page.url().split("?")[0]!;

  await test.step("4. Создать диагностику", async () => {
    await page.getByRole("link", { name: "Новая диагностика" }).last().click();
    await page.getByLabel("Текущий пробег, км").fill("91500");
    await page.getByLabel("Общий комментарий").fill("Осмотр перед дальней поездкой.");
    await page.getByRole("button", { name: "Начать осмотр" }).click();
    await expect(page).toHaveURL(/step=checks/);
    await page.getByRole("button", { name: /Тормозная система/ }).click();
    await page.getByRole("radiogroup", { name: "Передние колодки" }).getByRole("radio", { name: "Требуется ремонт" }).click();
    await page.getByRole("button", { name: "Остальное исправно" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Проверено 6 из" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: /Тормозная система/ }).click();
    await expect(page.getByRole("radiogroup", { name: "Передние колодки" }).getByRole("radio", { name: "Требуется ремонт" })).toBeChecked();
    await shot(page, "checks");
  });

  await test.step("5. Добавить неисправность и фотографию", async () => {
    await page.getByRole("link", { name: "Перейти к неисправностям" }).click();
    await page.getByRole("button", { name: "Передние колодки" }).click();
    await page.getByRole("button", { name: "Сохранить неисправность" }).click();
    await expect(page.getByText("Напишите рекомендацию").first()).toBeVisible();
    await page.getByLabel("Описание").fill("Остаток накладки 2 мм.");
    await page.getByLabel("Рекомендация мастера").fill("Заменить передние колодки");
    await page.getByLabel(/Предварительная стоимость/).fill("28 000");
    const photo = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: "#7a3b2e" } }).jpeg().toBuffer();
    await page.getByLabel("Добавить фотографии").setInputFiles({ name: "pads.jpg", mimeType: "image/jpeg", buffer: photo });
    await page.getByRole("button", { name: "Сохранить неисправность" }).click();
    await expect(page.getByRole("heading", { name: "Передние колодки" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Фото неисправности" })).toHaveCount(1);
    await shot(page, "defects");
  });

  await test.step("6. Сформировать отчёт и посмотреть предпросмотр", async () => {
    await page.getByRole("link", { name: "Предпросмотр" }).last().click();
    const preview = page.getByRole("region", { name: "Предпросмотр клиентского отчёта" });
    await expect(preview.getByText("Требуется ремонт").first()).toBeVisible();
    await expect(preview.getByRole("button", { name: "Согласен на ремонт" })).toBeDisabled();
    await shot(page, "preview");
  });

  let link = "";
  await test.step("7. Опубликовать", async () => {
    await page.getByRole("button", { name: "Опубликовать отчёт" }).click();
    await expect(page.getByText("Отчёт опубликован")).toBeVisible();
    link = await page.getByLabel("Ссылка для клиента").inputValue();
    expect(link).toMatch(/\/r\/[A-Za-z0-9_-]{43}$/);
    const whatsapp = await page.getByRole("link", { name: "Поделиться в WhatsApp" }).getAttribute("href");
    expect(whatsapp).toContain("https://wa.me/77001112233?text=");
    expect(decodeURIComponent(whatsapp!)).toContain(link);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "Скопировать ссылку" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
    await shot(page, "published");
  });

  // Телефон клиента: новый чистый профиль без cookie кабинета
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
  const clientContext = await browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, locale: "ru-RU" });
  const client = await clientContext.newPage();
  watch(client, errors);

  await test.step("8. Открыть ссылку в отдельном браузере", async () => {
    const response = await client.goto(link);
    expect(response!.status()).toBe(200);
    expect(response!.headers()["referrer-policy"]).toBe("no-referrer");
    expect(response!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    await expect(client.getByText("Азимут Моторс").first()).toBeVisible();
    await expect(client.getByRole("heading", { name: /Toyota Corolla/ })).toBeVisible();
    const image = client.getByRole("img", { name: /фото 1/ });
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    expect(await client.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  await test.step("9. Принять решение", async () => {
    await client.getByRole("button", { name: "Согласен на ремонт" }).click();
    await expect(client.getByText("Вы согласились на ремонт")).toBeVisible();
    await expect(client.getByText("Все решения приняты")).toBeVisible();
    await client.reload();
    await expect(client.getByRole("button", { name: "Согласен на ремонт" })).toHaveAttribute("aria-pressed", "true");
    await shot(client, "client-report");
  });

  await test.step("10. Увидеть решение в кабинете", async () => {
    await page.reload();
    const row = page.getByTestId("decision-row");
    await expect(row.getByText("Согласовано", { exact: true })).toBeVisible();
    await expect(row.getByText(/Решение \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/)).toBeVisible();
    await expect(row.getByText("Выполнено")).toHaveCount(0);
    await expect(page.getByText(/Клиент открыл отчёт/)).toBeVisible();
  });

  await test.step("11. Отметить ремонт выполненным", async () => {
    await page.getByRole("link", { name: "Отметить выполненные работы" }).click();
    await expect(page.getByRole("checkbox", { name: /Передние колодки/ }).first()).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /После работы всё исправно: Тормозная система/ })).toBeChecked();
    await page.getByLabel("Установленные детали").fill("Колодки передние, комплект");
    await page.getByLabel("Итоговый пробег, км").fill("91620");
    await page.getByLabel("Комментарий").fill("Диски в допуске.");
    await shot(page, "complete-work");
    await page.getByRole("button", { name: "Записать в историю" }).click();
    await expect(page).toHaveURL(/tab=done/);
  });

  await test.step("12. Увидеть работу в истории автомобиля", async () => {
    await expect(page.getByText("Детали: Колодки передние, комплект")).toBeVisible();
    await expect(page.getByText("91 620 км").first()).toBeVisible();
    await shot(page, "vehicle-card");
    await page.goto(`/history?q=${plate}`);
    await expect(page.getByText("Заменить передние колодки")).toBeVisible();
    await client.reload();
    await expect(client.getByText(/Работа выполнена/)).toBeVisible();
    await page.goto(vehicleUrl);
    await expect(page.getByText(/Ещё не выполнено/)).toHaveCount(0);
  });

  await test.step("Диагностика обновилась у мастера и у клиента", async () => {
    await expect(page.getByText("Неисправности устранены.").first()).toBeVisible();
    await page.getByRole("link", { name: "Открыть", exact: true }).click();
    await expect(page.getByText("Неисправности устранены")).toBeVisible();
    await expect(page.getByText("При осмотре: требуется ремонт")).toBeVisible();
    await expect(page.getByRole("img", { name: /Тормозная система: исправно/ })).toBeVisible();
    await shot(page, "report-after-work");
    await expect(client.getByRole("heading", { name: "Неисправности устранены" })).toBeVisible();
    await expect(client.getByRole("list", { name: "Состояние систем" }).getByText(": Исправно").first()).toBeAttached();
    await expect(client.getByText("Требуется ремонт", { exact: true })).toHaveCount(0);
    await shot(client, "client-after-work");
  });

  await clientContext.close();
  expect(errors).toEqual([]);
});

test("без входа кабинет и файлы закрыты, демо-входа в production нет", async ({ page, request }) => {
  for (const path of ["/dashboard", "/vehicles", "/inspections/new", "/settings", "/history"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(page.getByRole("button", { name: "Открыть демо-кабинет" })).toHaveCount(0);
  expect((await request.get("/api/files/abcdefghij1234567890")).status()).toBe(401);
  const upload = await request.post("/api/uploads", { multipart: { file: "x" }, headers: { origin: "https://evil.example" } });
  expect(upload.status()).toBe(403);
  const missing = await page.goto(`/r/${"A".repeat(43)}`);
  await expect(page.getByRole("heading", { name: "Отчёт недоступен" })).toBeVisible();
  expect(missing!.headers()["x-robots-tag"]).toContain("noindex");
});

test("настройки влияют на клиентский отчёт, поиск не зависит от регистра", async ({ page }) => {
  const errors: string[] = [];
  watch(page, errors);
  await login(page);
  await page.goto("/customers?q=" + encodeURIComponent("мадина"));
  await expect(page.getByRole("link", { name: /Мадина Оспанова/ })).toBeVisible();
  await page.goto("/vehicles?q=" + encodeURIComponent("123 abc"));
  await expect(page.getByRole("link", { name: /Camry/ })).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("Название").fill("Азимут Моторс Плюс");
  await page.getByRole("checkbox", { name: "Показывать стоимость работ" }).uncheck();
  // Шумная картинка почти не сжимается: около 2 МБ, больше стандартного лимита серверных действий (1 МБ)
  const logo = await sharp({ create: { width: 900, height: 900, channels: 3, background: "#0f766e", noise: { type: "gaussian", mean: 128, sigma: 40 } } }).png().toBuffer();
  expect(logo.length).toBeGreaterThan(1024 * 1024);
  await page.getByLabel("Выбрать файл").setInputFiles({ name: "huge.png", mimeType: "image/png", buffer: Buffer.alloc(4 * 1024 * 1024) });
  await expect(page.getByText("Файл больше 3 МБ")).toBeVisible();
  await page.getByLabel("Выбрать файл").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await page.getByRole("button", { name: "Загрузить" }).click();
  await expect(page.getByRole("img", { name: "Логотип автосервиса" })).toBeVisible();
  await page.getByRole("button", { name: "Сохранить настройки" }).click();
  await expect(page.getByText("Настройки сохранены")).toBeVisible();

  await page.goto("/inspections?status=pending");
  await page.getByRole("link", { name: /123 ABC/ }).click();
  const link = await page.getByLabel("Ссылка для клиента").inputValue();
  await page.goto(link);
  await expect(page.getByText("Азимут Моторс Плюс").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("₸");
  await expect.poll(() => page.locator("header img").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
