"use client";
import { useState } from "react";
import { buttonClass } from "./styles";

/**
 * Системное поле файла подписано на языке браузера, поэтому показываем свою кнопку по-русски.
 * Слишком большой файл отклоняется сразу: сервер оборвал бы такой запрос без понятного сообщения.
 */
export function FileField({ name, label, accept, maxMb }: { name: string; label: string; accept: string; maxMb: number }) {
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <label className={buttonClass("secondary", "md", "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent")}>
        {label}
        <input type="file" name={name} accept={accept} className="sr-only" onChange={(e) => {
          const file = e.target.files?.[0];
          const tooBig = !!file && file.size > maxMb * 1024 * 1024;
          if (tooBig) e.target.value = "";
          setError(tooBig ? `Файл больше ${maxMb} МБ, выберите поменьше` : "");
          setFileName(tooBig ? "" : (file?.name ?? ""));
        }} />
      </label>
      <span className={`max-w-64 text-[13px] ${error ? "text-bad" : "truncate text-faint"}`} aria-live="polite">{error || fileName || "Файл не выбран"}</span>
    </div>
  );
}
