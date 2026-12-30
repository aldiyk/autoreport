/** С марта 2024 года весь Казахстан живёт по UTC+5. */
export const TIME_ZONE = "Asia/Almaty";

const dateShort = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const dateLong = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE,
});
const isoDay = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE });
const number = new Intl.NumberFormat("ru-RU");

/** Для полей типа date (без времени). */
export const formatDate = (d: Date) => dateShort.format(d);
export const formatDateLong = (d: Date) => dateLong.format(d).replace(/\s*г\.$/, "");
/** Для моментов времени — в часовом поясе Казахстана. */
export const formatDateTime = (d: Date) => dateTime.format(d);
export const todayISO = (now = new Date()) => isoDay.format(now);
export const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

export const formatNumber = (n: number) => number.format(n);
export const formatMoney = (n: number) => `${number.format(n)}\u00a0₸`;
export const formatMileage = (n: number) => `${number.format(n)}\u00a0км`;

export function plural(n: number, forms: [one: string, few: string, many: string]) {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}
export const countOf = (n: number, forms: [string, string, string]) => `${formatNumber(n)} ${plural(n, forms)}`;

export function formatPhone(phone: string) {
  const m = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+7 ${m[1]} ${m[2]}-${m[3]}-${m[4]}` : phone;
}

/** Казахстанский номер «123ABC02» делится на основную часть и код региона. */
export function plateParts(plate: string): { main: string; region: string | null } {
  const m = /^(\d{3})([A-Z]{2,3})(\d{2})$/.exec(plate);
  return m ? { main: `${m[1]} ${m[2]}`, region: m[3]! } : { main: plate, region: null };
}
export function formatPlate(plate: string) {
  const { main, region } = plateParts(plate);
  return region ? `${main} ${region}` : main;
}

const relative = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
export function formatRelative(date: Date, now = new Date()) {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "только что";
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  if (abs < 86400 * 30) return relative.format(Math.round(seconds / 86400), "day");
  return dateTime.format(date);
}
