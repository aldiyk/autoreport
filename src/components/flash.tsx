"use client";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useToast } from "./ui/toast";

// Только коды из этого списка: произвольный текст из адресной строки не показываем
const MESSAGES: Record<string, string> = {
  customer: "Клиент добавлен",
  vehicle: "Автомобиль добавлен",
  saved: "Изменения сохранены",
  deleted: "Черновик удалён",
  work: "Выполненные работы записаны в историю",
};

export function FlashToast() {
  const code = useSearchParams().get("flash");
  const toast = useToast();
  useEffect(() => {
    if (!code) return;
    if (MESSAGES[code]) toast(MESSAGES[code]);
    const url = new URL(window.location.href);
    url.searchParams.delete("flash");
    window.history.replaceState(null, "", url);
  }, [code, toast]);
  return null;
}
