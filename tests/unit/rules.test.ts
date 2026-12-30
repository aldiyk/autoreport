import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizePhone, normalizePlate, normalizeVin } from "@/lib/normalize";
import { currentState, systemsBreakdown, verdict } from "@/lib/report";
import { defectSchema, vehicleSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { isDemoLoginEnabled } from "@/server/env";
import { processImage } from "@/server/images";
import { rateLimit } from "@/server/ratelimit";
import { createToken, isTokenShaped } from "@/server/tokens";

describe("номера и телефоны", () => {
  it("кириллические буквы на номере и в VIN совпадают с латинскими", () => {
    expect(normalizePlate("123 авс 02")).toBe("123ABC02");
    expect(normalizeVin("jtnb11hк000000001")).toBe("JTNB11HK000000001");
  });

  it("приводит казахстанские телефоны к одному виду", () => {
    for (const input of ["8 701 123-45-67", "+7 (701) 123 45 67", "7011234567"]) expect(normalizePhone(input)).toBe("+77011234567");
    expect(normalizePhone("позвоните позже")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("проверка форм", () => {
  const car = { make: "Toyota", model: "Camry", year: "2019", plate: "123 ABC 02", vin: "", mileage: "124 500" };

  it("принимает пробег с пробелами и пустой VIN", () => {
    expect(vehicleSchema.parse(car)).toMatchObject({ plate: "123ABC02", mileage: 124500, vin: null });
  });

  it("отклоняет неверный VIN и отрицательный пробег", () => {
    expect(vehicleSchema.safeParse({ ...car, vin: "IOQ" }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...car, mileage: "-5" }).success).toBe(false);
  });

  it("требует рекомендацию: без неё клиенту нечего решать", () => {
    const result = defectSchema.safeParse({ category: "BRAKES", title: "Колодки", severity: "HIGH", recommendation: " " });
    expect(result.success).toBe(false);
  });
});

describe("итог отчёта", () => {
  it("берёт худшее из отмеченного мастером", () => {
    expect(verdict([{ status: "OK" }], []).level).toBe("ok");
    expect(verdict([{ status: "ATTENTION" }], []).level).toBe("attention");
    expect(verdict([{ status: "OK" }], [{ severity: "CRITICAL" }]).title).toBe("Есть критические неисправности");
    expect(verdict([{ status: "NOT_CHECKED" }], []).level).toBe("unchecked");
  });

  it("считает системы по состояниям", () => {
    expect(systemsBreakdown([{ status: "REPAIR" }, { status: "OK" }, { status: "OK" }, { status: "NOT_CHECKED" }]))
      .toBe("Из 4 систем: 1 требует ремонта, 2 в порядке, без проверки: 1");
  });
});

describe("состояние после ремонта", () => {
  const items = [
    { category: "BRAKES", status: "REPAIR" },
    { category: "ENGINE", status: "ATTENTION" },
  ] as const;
  const defect = (category: "BRAKES" | "ENGINE", restoredSystem: boolean | null) => ({
    category, severity: "HIGH" as const,
    recommendation: { workItem: restoredSystem === null ? null : { restoredSystem } },
  });
  const status = (state: ReturnType<typeof currentState>, category: string) => state.systems.find((s) => s.category === category)!.status;

  it("система остаётся проблемной, пока устранены не все её неисправности", () => {
    const state = currentState([...items], [defect("BRAKES", true), defect("BRAKES", null)]);
    expect(status(state, "BRAKES")).toBe("REPAIR");
    expect(state.verdict.title).toBe("Требуется ремонт");
  });

  it("не закрывает замечания в системах, где работ не было", () => {
    const state = currentState([...items], [defect("BRAKES", true)]);
    expect(status(state, "BRAKES")).toBe("OK");
    expect(status(state, "ENGINE")).toBe("ATTENTION");
    expect(state.verdict.title).toBe("Требует внимания");
  });
});

describe("защита", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("демо-вход невозможен в production даже с DEMO_MODE=true", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(isDemoLoginEnabled()).toBe(false);
    vi.stubEnv("NODE_ENV", "development");
    expect(isDemoLoginEnabled()).toBe(true);
    vi.stubEnv("DEMO_MODE", "");
    expect(isDemoLoginEnabled()).toBe(false);
  });

  it("клиентские токены длинные, случайные и проверяются по форме", () => {
    const tokens = new Set(Array.from({ length: 200 }, createToken));
    expect(tokens.size).toBe(200);
    expect([...tokens].every(isTokenShaped)).toBe(true);
    for (const bad of ["1", "../../etc/passwd", "a".repeat(44)]) expect(isTokenShaped(bad)).toBe(false);
  });

  it("пароль хранится только в виде хеша", async () => {
    const stored = await hashPassword("верный пароль");
    expect(stored).not.toContain("верный пароль");
    expect(await verifyPassword("верный пароль", stored)).toBe(true);
    expect(await verifyPassword("другой", stored)).toBe(false);
  });

  it("ограничивает число попыток и сбрасывает счётчик по окну", () => {
    expect([1, 2, 3].map(() => rateLimit("unit", 2, 1000, 0))).toEqual([true, true, false]);
    expect(rateLimit("unit", 2, 1000, 1001)).toBe(true);
  });

  it("не принимает под видом фото посторонние файлы и SVG", async () => {
    const options = { maxSide: 1600, format: "jpg" as const };
    await expect(processImage(Buffer.from("<?php echo 1; ?>"), options)).rejects.toThrow("Это не изображение");
    await expect(processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'), options)).rejects.toThrow("Это не изображение");
  });

  it("пересохраняет фото без метаданных и уменьшает большие", async () => {
    const source = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#888" } })
      .withExif({ IFD0: { Copyright: "secret" } }).jpeg().toBuffer();
    const result = await processImage(source, { maxSide: 1600, format: "jpg" });
    expect(result).toMatchObject({ width: 1600, height: 800 });
    expect((await sharp(result.data).metadata()).exif).toBeUndefined();
  });
});
