import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="panel rounded-2xl px-8 py-10">
        <h1 className="text-[20px] font-semibold">Страница не найдена</h1>
        <p className="mt-2 max-w-sm text-muted">Проверьте адрес. Если это ссылка на отчёт, попросите автосервис прислать её ещё раз.</p>
        <LinkButton href="/" className="mt-5">На главную</LinkButton>
      </div>
    </main>
  );
}
