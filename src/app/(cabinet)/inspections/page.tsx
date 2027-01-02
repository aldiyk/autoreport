import { ClipboardCheck, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchInput } from "@/components/filters";
import { InspectionList } from "@/components/inspection-list";
import { Card, EmptyState, LinkButton, PageHeader, Pagination, cn } from "@/components/ui";
import { requireSession } from "@/server/auth/session";
import { INSPECTION_FILTERS, listInspections } from "@/server/services/inspections";

export const metadata: Metadata = { title: "Диагностики" };

export default async function InspectionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const session = await requireSession();
  const { q, status, page } = await searchParams;
  const result = await listInspections(session, { q, status, page: Number(page) });
  const href = (value?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (value) params.set("status", value);
    return `/inspections?${params}`;
  };
  return (
    <>
      <PageHeader title="Диагностики" actions={<LinkButton href="/inspections/new" variant="primary" className="md:hidden"><Plus className="size-4" aria-hidden />Новая диагностика</LinkButton>} />
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Фильтр по статусу" className="panel flex gap-1 overflow-x-auto p-1">
          {[["", "Все"], ...Object.entries(INSPECTION_FILTERS)].map(([value, label]) => (
            <Link key={value} href={href(value)} aria-current={(status ?? "") === value ? "true" : undefined}
              className={cn("flex h-9 shrink-0 items-center rounded-md px-3 text-[13px] sm:h-8", (status ?? "") === value ? "bg-ink font-medium text-white shadow-[0_4px_10px_-6px_rgb(24_33_47/0.6)]" : "text-muted hover:bg-sunken hover:text-ink")}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex lg:w-80"><SearchInput placeholder="Номер, модель или клиент" /></div>
      </div>
      <Card className="overflow-hidden">
        {result.rows.length ? (
          <>
            <InspectionList rows={result.rows} />
            <Pagination {...result} params={{ q, status }} path="/inspections" />
          </>
        ) : q || status ? (
          <EmptyState icon={SearchX} title="Ничего не нашлось" action={<LinkButton href="/inspections">Показать все</LinkButton>} />
        ) : (
          <EmptyState icon={ClipboardCheck} title="Диагностик пока нет" text="Выберите автомобиль и отметьте, что в порядке, а что нет." action={<LinkButton href="/inspections/new" variant="primary">Начать диагностику</LinkButton>} />
        )}
      </Card>
    </>
  );
}
