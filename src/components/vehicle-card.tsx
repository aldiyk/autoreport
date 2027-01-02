import { Car, UserRound } from "lucide-react";
import Link from "next/link";
import { formatDate, formatMileage } from "@/lib/format";
import { serviceStatus } from "@/lib/service-status";
import type { VehicleCardRow } from "@/server/services/vehicles";
import { Plate } from "./plate";
import { Badge } from "./ui";

export function VehicleCard({ vehicle }: { vehicle: VehicleCardRow }) {
  const status = serviceStatus(vehicle.inspections.flatMap((i) => i.recommendations), vehicle.lastVisitAt);
  return (
    <Link href={`/vehicles/${vehicle.id}`} className="panel lift flex h-full flex-col overflow-hidden">
      <div className="chrome relative border-b border-line px-4 pt-3.5 pb-3">
        <Car className="pointer-events-none absolute right-3 bottom-1.5 size-16 text-line-strong/70" strokeWidth={1} aria-hidden />
        <div className="truncate text-[17px] leading-snug font-semibold tracking-[-0.015em]">{vehicle.make} {vehicle.model}</div>
        <div className="num text-[12px] text-faint">{vehicle.year} г.</div>
        <div className="relative mt-2.5"><Plate plate={vehicle.plate} size="md" /></div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2 text-muted">
          <UserRound className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="truncate">{vehicle.customer.name}</span>
        </div>
        <div><Badge tone={status.tone}>{status.label}</Badge></div>
        <dl className="num mt-auto grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line pt-2.5">
          <div>
            <dt className="text-[11px] text-faint">Пробег</dt>
            <dd className="text-[13px] font-medium">{formatMileage(vehicle.mileage)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-faint">Последний визит</dt>
            <dd className="text-[13px] font-medium">{vehicle.lastVisitAt ? formatDate(vehicle.lastVisitAt) : "не было"}</dd>
          </div>
          {vehicle.vin && (
            <div className="col-span-2 min-w-0">
              <dt className="text-[11px] text-faint">VIN</dt>
              <dd className="truncate text-[12px] text-muted">{vehicle.vin}</dd>
            </div>
          )}
        </dl>
      </div>
    </Link>
  );
}
