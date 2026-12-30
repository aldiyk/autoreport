export default function Loading() {
  return (
    <div role="status" aria-label="Загрузка">
      <div className="skeleton mb-6 h-7 w-52" />
      <div className="skeleton mb-4 h-24" />
      <div className="rounded-xl border border-line bg-surface p-4">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton my-3 h-6" />)}
      </div>
    </div>
  );
}
