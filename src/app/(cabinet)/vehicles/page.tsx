import { Car, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import { FilterSelect, SearchInput } from "@/components/filters";
import { Card, EmptyState, LinkButton, PageHeader, Pagination } from "@/components/ui";
import { VehicleCard } from "@/components/vehicle-card";
import { requireSession } from "@/server/auth/session";
import { listMakes, listVehicles, VEHICLE_FILTERS, VEHICLE_SORTS } from "@/server/services/vehicles";

export const metadata: Metadata = { title: "Автомобили" };

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<Record<"q" | "make" | "filter" | "sort" | "page", string | undefined>> }) {
  const session = await requireSession();
  const query = await searchParams;
  const [result, makes] = await Promise.all([listVehicles(session, { ...query, page: Number(query.page) }), listMakes(session)]);
  const filtered = !!(query.q || query.make || query.filter);

  return (
    <>
      <PageHeader title="Автомобили" actions={<LinkButton href="/vehicles/new" variant="primary"><Plus className="size-4" aria-hidden />Добавить автомобиль</LinkButton>} />
      <div className="panel mb-4 flex flex-wrap gap-2 p-2.5">
        <SearchInput placeholder="Госномер, VIN, марка или модель" />
        <FilterSelect name="make" label="Марка" allLabel="Все марки" options={makes.map((m) => [m, m])} />
        <FilterSelect name="filter" label="Состояние" allLabel="Любое состояние" options={Object.entries(VEHICLE_FILTERS)} />
        <FilterSelect name="sort" label="Сортировка" options={Object.entries(VEHICLE_SORTS)} />
      </div>
      {result.rows.length ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {result.rows.map((v) => <li key={v.id}><VehicleCard vehicle={v} /></li>)}
          </ul>
          {result.pages > 1 && (
            <Card className="mt-3 [&>nav]:border-t-0">
              <Pagination {...result} params={{ q: query.q, make: query.make, filter: query.filter, sort: query.sort }} path="/vehicles" />
            </Card>
          )}
        </>
      ) : (
        <Card>
          {filtered
            ? <EmptyState icon={SearchX} title="Ничего не нашлось" text="Измените запрос или сбросьте фильтры." action={<LinkButton href="/vehicles">Сбросить</LinkButton>} />
            : <EmptyState icon={Car} title="Автомобилей пока нет" action={<LinkButton href="/vehicles/new" variant="primary">Добавить автомобиль</LinkButton>} />}
        </Card>
      )}
    </>
  );
}
