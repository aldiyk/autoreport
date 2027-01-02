"use client";
import { buttonClass } from "@/components/ui/styles";

export default function ErrorPage({ retry, reset }: { error: Error; retry?: () => void; reset: () => void }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center px-6 text-center">
      <div role="alert" className="panel rounded-2xl px-8 py-10">
        <h1 className="text-[20px] font-semibold">Не получилось загрузить страницу</h1>
        <p className="mt-2 max-w-sm text-muted">Проверьте интернет и повторите. Если ошибка повторяется, сообщите администратору.</p>
        <button type="button" className={buttonClass("primary", "md", "mt-5")} onClick={() => (retry ?? reset)()}>Повторить</button>
      </div>
    </main>
  );
}
