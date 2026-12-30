import Link from "next/link";
import { formatDate, formatMoney } from "@/lib/format";
import { currentState } from "@/lib/report";
import type { InspectionListRow } from "@/server/services/inspections";
import { Plate } from "./plate";
import { InspectionBadge } from "./status";
import { SystemStrip } from "./system-strip";

/** Раскладка зависит от ширины самого списка, а не окна: на главной он стоит в узкой колонке. */
const wide = "@4xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_92px_minmax(0,0.9fr)_170px] @4xl:items-center @4xl:gap-4";

export function InspectionList({ rows }: { rows: InspectionListRow[] }) {
  return (
    <div className="@container">
      <div aria-hidden className={`hidden border-b border-line px-5 py-2 text-[12px] text-faint @4xl:grid ${wide}`}>
        <span>Автомобиль</span><span>Клиент</span><span>Дата</span><span>9 систем</span><span>Статус</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const sum = row.recommendations.reduce((s, r) => s + (r.estimatedCost ?? 0), 0);
          return (
            <li key={row.id}>
              <Link href={`/inspections/${row.id}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-3 hover:bg-canvas sm:px-5 ${wide}`}>
                <span className="col-span-2 flex min-w-0 items-center gap-2.5 @md:col-span-1">
                  <Plate plate={row.vehicle.plate} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{row.vehicle.make} {row.vehicle.model}</span>
                    <span className="num block truncate text-[12px] text-faint">№{row.number}{sum > 0 && `, работы на ${formatMoney(sum)}`}</span>
                  </span>
                </span>
                <span className="order-last col-span-2 @md:order-none @md:col-span-1 @md:justify-self-end @4xl:order-last @4xl:justify-self-start">
                  <InspectionBadge status={row.status} recommendations={row.recommendations} />
                </span>
                <span className="min-w-0 truncate text-muted">
                  {row.vehicle.customer.name}
                  <span className="num text-[12px] text-faint @4xl:hidden">, {formatDate(row.date)}</span>
                </span>
                <span className="num hidden text-muted @4xl:block">{formatDate(row.date)}</span>
                <SystemStrip systems={currentState(row.items, row.defects).systems} className="w-28 self-center justify-self-end @4xl:w-full @4xl:max-w-52 @4xl:justify-self-start" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
