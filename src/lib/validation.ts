import { z } from "zod";
import { CATEGORY_ORDER } from "./checklist";
import { todayISO } from "./format";
import { normalizePhone, normalizePlate, normalizeVin } from "./normalize";

const str = z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string());
const required = (message: string, max = 120) =>
  str.pipe(z.string().min(1, message).max(max, `Не длиннее ${max} символов`));
const optional = (max: number) =>
  str.pipe(z.string().max(max, `Не длиннее ${max} символов`)).transform((v) => v || null);
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

/** Целое число из поля формы: допускает пробелы как разделители тысяч. */
const digits = (v: unknown) => (typeof v === "number" ? String(v) : typeof v === "string" ? v.replace(/\s/g, "") : "");
const integer = (message: string, max: number) =>
  z.preprocess(digits, z.string().regex(/^\d+$/, message).transform(Number).pipe(z.number().max(max, "Слишком большое значение")));
const optionalInteger = (max: number) =>
  z.preprocess(
    digits,
    z.string().regex(/^\d*$/, "Только целое число").transform((v) => (v === "" ? null : Number(v))).pipe(z.number().max(max, "Слишком большое значение").nullable()),
  );

const phone = required("Укажите телефон", 30).transform((v, ctx) => {
  const normalized = normalizePhone(v);
  if (!normalized) ctx.addIssue({ code: "custom", message: "Проверьте номер, например +7 701 123-45-67" });
  return normalized ?? "";
});
const optionalPhone = optional(30).transform((v, ctx) => {
  if (!v) return null;
  const normalized = normalizePhone(v);
  if (!normalized) ctx.addIssue({ code: "custom", message: "Проверьте номер телефона" });
  return normalized;
});
const email = optional(120).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Проверьте адрес почты");

const day = (message: string) =>
  required(message, 10).pipe(
    z.string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, message)
      .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), message)
      .refine((v) => v <= todayISO(), "Дата не может быть в будущем")
      .refine((v) => v >= "1990-01-01", "Слишком ранняя дата"),
  ).transform((v) => new Date(`${v}T00:00:00Z`));

export const loginSchema = z.object({
  email: required("Укажите почту").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Укажите пароль").max(200),
});

export const customerSchema = z.object({
  name: required("Укажите имя клиента"),
  phone,
  email,
  note: optional(500),
});

export const vehicleSchema = z.object({
  make: required("Укажите марку", 60),
  model: required("Укажите модель", 60),
  year: integer("Укажите год выпуска", new Date().getFullYear() + 1).refine((y) => y >= 1950, "Год не раньше 1950"),
  plate: required("Укажите госномер", 20)
    .transform(normalizePlate)
    .pipe(z.string().regex(/^[A-Z0-9]{2,12}$/, "Только латинские буквы и цифры, например 123 ABC 02")),
  vin: optional(30)
    .transform((v) => (v ? normalizeVin(v) : null))
    .refine((v) => v === null || /^[A-HJ-NPR-Z0-9]{17}$/.test(v), "VIN состоит из 17 знаков, без букв I, O и Q"),
  mileage: integer("Укажите пробег", 3_000_000),
});

export const inspectionInfoSchema = z.object({
  date: day("Укажите дату диагностики"),
  mileage: integer("Укажите пробег", 3_000_000),
  masterName: required("Укажите имя мастера", 80),
  comment: optional(2000),
});

export const defectSchema = z.object({
  category: z.enum(CATEGORY_ORDER as [string, ...string[]], "Выберите категорию").transform((v) => v as (typeof CATEGORY_ORDER)[number]),
  title: required("Назовите неисправность"),
  description: optional(2000),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"], "Выберите важность"),
  recommendation: required("Напишите рекомендацию: по ней клиент примет решение", 1000),
  estimatedCost: optionalInteger(100_000_000),
});

export const workOrderSchema = z.object({
  performedAt: day("Укажите дату выполнения"),
  mileage: integer("Укажите итоговый пробег", 3_000_000),
  comment: optional(2000),
  confirmUnapproved: checkbox,
  items: z
    .array(
      z.object({
        recommendationId: optional(40),
        title: required("Укажите название работы", 160),
        parts: optional(500),
        cost: optionalInteger(100_000_000),
        restoredSystem: checkbox,
      }),
    )
    .min(1, "Отметьте хотя бы одну выполненную работу")
    .max(50),
});

export const organizationSchema = z.object({
  name: required("Укажите название автосервиса"),
  address: optional(200),
  phone: optionalPhone,
  email,
  whatsapp: optionalPhone,
  website: optional(200),
  workingHours: optional(120),
  reportNote: optional(500),
  showPrices: checkbox,
  showMasterName: checkbox,
  showCheckedItems: checkbox,
  showVin: checkbox,
});

/** Первая ошибка по каждому полю — для показа под полями формы. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    result[key] ??= issue.message;
  }
  return result;
}
