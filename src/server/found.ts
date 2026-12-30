import { notFound } from "next/navigation";
import { NotFoundError } from "./errors";

/** «Нет такой записи» и «запись чужой СТО» выглядят одинаково: обычная страница 404. */
export async function found<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}
