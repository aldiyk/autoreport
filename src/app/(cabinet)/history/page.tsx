import { History, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchInput } from "@/components/filters";
import { Plate } from "@/components/plate";
import { Card, EmptyState, PageHeader, Pagination } from "@/components/ui";
import { formatDate, formatMileage, formatMoney } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { listWorkOrders } from "@/server/services/workorders";

export const metadata: Metadata = { title: "История обслуживания" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const session = await requireSession();
  const { q, page } = await searchParams;
  const result = await listWorkOrders(session, { q, page: Number(page) });
  return (
    <>
      <PageHeader title="История обслуживания" description="Только фактически выполненные работы." />
      <div className="mb-3 flex max-w-md"><SearchInput placeholder="Госномер, модель, работа или деталь" /></div>
      <Card className="overflow-hidden">
        {result.rows.length ? (
          <>
            <ul className="divide-y divide-line">
              {result.rows.map((order) => {
                const total = order.items.reduce((s, i) => s + (i.cost ?? 0), 0);
                return (
                  <li key={order.id} className="gap-6 px-4 py-4 sm:px-5 md:grid md:grid-cols-[230px_minmax(0,1fr)_150px]">
                    <div>
                      <div className="num font-semibold">{formatDate(order.performedAt)}</div>
                      <Link href={`/vehicles/${order.vehicle.id}?tab=done`} className="mt-1.5 flex items-center gap-2 hover:text-accent">
                        <Plate plate={order.vehicle.plate} />
                        <span className="truncate">{order.vehicle.make} {order.vehicle.model}</span>
                      </Link>
                    </div>
                    <div className="mt-3 min-w-0 md:mt-0">
                      <ul className="space-y-1.5">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <span className="block">{item.title}</span>
                            {item.parts && <span className="block text-[13px] text-muted">Детали: {item.parts}</span>}
                          </li>
                        ))}
                      </ul>
                      {order.comment && <p className="mt-2 text-[13px] text-faint">{order.comment}</p>}
                    </div>
                    <div className="num mt-2 flex justify-between gap-3 md:mt-0 md:block md:text-right">
                      <div className="font-medium">{total > 0 ? formatMoney(total) : ""}</div>
                      <div className="text-[13px] text-faint">{formatMileage(order.mileage)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination {...result} params={{ q }} path="/history" />
          </>
        ) : q ? (
          <EmptyState icon={SearchX} title="Ничего не нашлось" />
        ) : (
          <EmptyState icon={History} title="История пока пустая" text="Откройте карточку автомобиля и отметьте выполненные работы." />
        )}
      </Card>
    </>
  );
}
