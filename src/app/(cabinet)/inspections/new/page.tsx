import { Car, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchInput } from "@/components/filters";
import { InfoForm } from "@/components/inspection/info-form";
import { Stepper } from "@/components/inspection/stepper";
import { Plate } from "@/components/plate";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { formatDate, formatMileage, todayISO } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { listInspections } from "@/server/services/inspections";
import { getVehicle, listVehicles } from "@/server/services/vehicles";
import { createInspection } from "../actions";

export const metadata: Metadata = { title: "Новая диагностика" };

export default async function NewInspectionPage({ searchParams }: { searchParams: Promise<{ vehicle?: string; q?: string }> }) {
  const session = await requireSession();
  const { vehicle: vehicleId, q } = await searchParams;

  if (!vehicleId) {
    const { rows, total } = await listVehicles(session, { q, pageSize: 10 });
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Новая диагностика" back={{ href: "/inspections", label: "Диагностики" }} />
        <Stepper current="vehicle" />
        <div className="mb-3 flex flex-wrap gap-2">
          <SearchInput placeholder="Госномер, VIN, марка или модель" />
          <LinkButton href="/vehicles/new?next=inspection"><Plus className="size-4" aria-hidden />Новый автомобиль</LinkButton>
        </div>
        <Card className="overflow-hidden">
          {rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((v) => (
                <li key={v.id}>
                  <Link href={`/inspections/new?vehicle=${v.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas sm:px-5">
                    <Plate plate={v.plate} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{v.make} {v.model} <span className="font-normal text-faint">{v.year}</span></span>
                      <span className="block truncate text-[13px] text-muted">{v.customer.name}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Car} title={q ? "Такого автомобиля нет" : "Автомобилей пока нет"} action={<LinkButton href="/vehicles/new?next=inspection" variant="primary">Добавить автомобиль</LinkButton>} />
          )}
          {total > rows.length && <p className="border-t border-line px-5 py-2.5 text-[13px] text-faint">Показаны {rows.length} из {total}. Уточните поиск.</p>}
        </Card>
      </div>
    );
  }

  const vehicle = await found(getVehicle(session, vehicleId));
  const drafts = (await listInspections(session, { status: "draft", q: vehicle.plate })).rows.filter((r) => r.vehicleId === vehicle.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Новая диагностика" back={{ href: "/inspections/new", label: "Выбрать другой автомобиль" }} />
      <Stepper current="info" />
      <Card className="mb-3 flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
        <Plate plate={vehicle.plate} size="md" />
        <div>
          <div className="font-medium">{vehicle.make} {vehicle.model} {vehicle.year}</div>
          <div className="text-[13px] text-muted">{vehicle.customer.name}, пробег {formatMileage(vehicle.mileage)}</div>
        </div>
      </Card>
      {drafts.map((d) => (
        <Link key={d.id} href={`/inspections/${d.id}/edit`} className="mb-3 block rounded-xl border border-warn-dot/40 bg-warn-soft px-4 py-3 font-medium text-warn sm:px-5">
          Есть незаконченный черновик №{d.number} от {formatDate(d.date)}. Продолжить его
        </Link>
      ))}
      <Card className="p-4 sm:p-6">
        <InfoForm action={createInspection.bind(null, vehicle.id)} today={todayISO()} submitLabel="Начать осмотр"
          defaults={{ date: todayISO(), mileage: vehicle.mileage, masterName: session.userName, comment: "" }} />
      </Card>
    </div>
  );
}
