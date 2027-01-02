import { FileX2 } from "lucide-react";

export default function ReportNotFound() {
  return (
    <main className="report-backdrop grid min-h-dvh place-items-center px-6 text-center">
      <div className="glass rounded-2xl px-8 py-10">
        <FileX2 className="mx-auto size-8 text-faint" strokeWidth={1.5} aria-hidden />
        <h1 className="mt-3 text-[20px] font-semibold">Отчёт недоступен</h1>
        <p className="mt-2 max-w-sm text-muted">Возможно, ссылка устарела или отчёт сейчас редактируют. Напишите в автосервис, чтобы получить новую ссылку.</p>
      </div>
    </main>
  );
}
