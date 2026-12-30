export default function Loading() {
  return (
    <div role="status" aria-label="Загружаем отчёт" className="mx-auto max-w-[640px] space-y-4 p-4">
      <div className="skeleton h-16" />
      <div className="skeleton h-56" />
      <div className="skeleton h-40" />
    </div>
  );
}
