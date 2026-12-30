"use client";
import { useEffect } from "react";
import { viewed } from "./actions";

/** Отмечаем открытие из браузера, чтобы боты предпросмотра ссылок не считались клиентом. */
export function ViewBeacon({ token }: { token: string }) {
  useEffect(() => { void viewed(token).catch(() => {}); }, [token]);
  return null;
}
