import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { fieldErrors } from "@/lib/validation";
import { AppError } from "./errors";

export type FormState = { success?: string; error?: string; fields?: Record<string, string> };

export function parseInput<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields = fieldErrors(result.error);
    throw new AppError(Object.keys(fields).length === 1 ? Object.values(fields)[0]! : "Проверьте поля формы", fields);
  }
  return result.data;
}

export const formObject = (data: FormData) => Object.fromEntries(data.entries());

/** Показывает пользователю только наши ошибки; технические подробности остаются в логе сервера. */
export async function runAction(fn: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await fn()) ?? {};
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) return { error: error.message, fields: error.fields };
    console.error(error);
    return { error: "Не получилось выполнить действие. Повторите попытку." };
  }
}
