export default function Loading() {
  return (
    <div className="report-backdrop min-h-dvh">
      <div role="status" aria-label="Загружаем отчёт" className="mx-auto max-w-[660px] space-y-4 p-2.5 sm:p-4">
        <div className="glass space-y-3 rounded-2xl p-4">
          <div className="skeleton h-12 w-2/3" />
          <div className="skeleton h-9 w-full" />
          <div className="skeleton h-24" />
          <div className="skeleton h-40" />
        </div>
        <div className="panel p-4"><div className="skeleton h-40" /></div>
      </div>
    </div>
  );
}
