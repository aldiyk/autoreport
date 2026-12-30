import { NotFoundError } from "./errors";

/**
 * Аргументы server actions приходят из браузера и могут быть чем угодно.
 * Объект или undefined вместо строки изменил бы смысл запроса к базе — не пропускаем.
 */
export function assertId(value: unknown): string {
  if (typeof value !== "string" || !/^[a-z0-9]{10,40}$/i.test(value)) throw new NotFoundError();
  return value;
}
