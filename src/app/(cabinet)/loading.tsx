export default function Loading() {
  return (
    <div role="status" aria-label="Загрузка">
      <div className="skeleton mb-6 h-7 w-52" />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="panel p-4"><div className="skeleton h-4 w-20" /><div className="skeleton mt-3 h-7 w-12" /></div>)}
      </div>
      <div className="panel p-4">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton my-3 h-6" />)}
      </div>
    </div>
  );
}
