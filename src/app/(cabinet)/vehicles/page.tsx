import { Car, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterSelect, SearchInput } from "@/components/filters";
import { Plate } from "@/components/plate";
import { Card, EmptyState, LinkButton, PageHeader, Pagination } from "@/components/ui";
import { formatDate, formatMileage } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { listMakes, listVehicles, VEHICLE_FILTERS, VEHICLE_SORTS } from "@/server/services/vehicles";

export const metadata: Metadata = { title: "Автомобили" };

const columns = "lg:grid lg:grid-cols-[124px_minmax(0,1.3fr)_minmax(0,1.3fr)_110px_minmax(0,1fr)_100px] lg:items-center lg:gap-4";

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<Record<"q" | "make" | "filter" | "sort" | "page", string | undefined>> }) {
  const session = await requireSession();
  const query = await searchParams;
  const [result, makes] = await Promise.all([listVehicles(session, { ...query, page: Number(query.page) }), listMakes(session)]);
  const filtered = !!(query.q || query.make || query.filter);

  return (
    <>
      <PageHeader title="Автомобили" actions={<LinkButton href="/vehicles/new" variant="primary"><Plus className="size-4" aria-hidden />Добавить автомобиль</LinkButton>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <SearchInput placeholder="Госномер, VIN, марка или модель" />
        <FilterSelect name="make" label="Марка" allLabel="Все марки" options={makes.map((m) => [m, m])} />
        <FilterSelect name="filter" label="Состояние" allLabel="Любое состояние" options={Object.entries(VEHICLE_FILTERS)} />
        <FilterSelect name="sort" label="Сортировка" options={Object.entries(VEHICLE_SORTS)} />
      </div>
      <Card className="overflow-hidden">
        {result.rows.length ? (
          <>
            <div aria-hidden className={`hidden border-b border-line px-5 py-2 text-[12px] text-faint ${columns}`}>
              <span>Госномер</span><span>Автомобиль</span><span>VIN</span><span className="text-right">Пробег</span><span>Владелец</span><span>Визит</span>
            </div>
            <ul className="divide-y divide-line">
              {result.rows.map((v) => (
                <li key={v.id}>
                  <Link href={`/vehicles/${v.id}`} className={`block px-4 py-3 hover:bg-canvas sm:px-5 ${columns}`}>
                    <span className="block"><Plate plate={v.plate} /></span>
                    <span className="mt-1.5 block truncate font-medium lg:mt-0">{v.make} {v.model} <span className="font-normal text-faint">{v.year}</span></span>
                    <span className="num block truncate text-[12px] text-faint">{v.vin ?? <span className="hidden lg:inline">не указан</span>}</span>
                    <span className="num mt-1 inline-block text-[13px] text-muted lg:mt-0 lg:block lg:text-right">{formatMileage(v.mileage)}</span>
                    <span className="ml-3 inline-block text-[13px] text-muted lg:ml-0 lg:block lg:truncate">{v.customer.name}</span>
                    <span className="num ml-3 inline-block text-[13px] text-faint lg:ml-0 lg:block lg:text-muted">
                      {v.lastVisitAt ? <><span className="lg:hidden">визит </span>{formatDate(v.lastVisitAt)}</> : <><span className="lg:hidden">визитов </span>не было</>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination {...result} params={{ q: query.q, make: query.make, filter: query.filter, sort: query.sort }} path="/vehicles" />
          </>
        ) : filtered ? (
          <EmptyState icon={SearchX} title="Ничего не нашлось" text="Измените запрос или сбросьте фильтры." action={<LinkButton href="/vehicles">Сбросить</LinkButton>} />
        ) : (
          <EmptyState icon={Car} title="Автомобилей пока нет" action={<LinkButton href="/vehicles/new" variant="primary">Добавить автомобиль</LinkButton>} />
        )}
      </Card>
    </>
  );
}
