import { Activity, Car, ClipboardCheck, Plus, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InspectionList } from "@/components/inspection-list";
import { Plate } from "@/components/plate";
import { Card, CardTitle, EmptyState, LinkButton, PageHeader, cn } from "@/components/ui";
import { countOf, formatMoney, formatRelative } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { getDashboard } from "@/server/services/dashboard";

export const metadata: Metadata = { title: "Главная" };

const DECISIONS = [
  { key: "approved", label: "Согласовано, ждёт выполнения", color: "bg-accent" },
  { key: "done", label: "Выполнено", color: "bg-ok-dot" },
  { key: "pending", label: "Ждёт решения клиента", color: "bg-idle-dot" },
  { key: "postponed", label: "Отложено", color: "bg-warn-dot" },
  { key: "declined", label: "Отказ", color: "bg-bad-dot" },
] as const;

const activityHref: Record<string, (id: string) => string> = {
  Inspection: (id) => `/inspections/${id}`,
  Vehicle: (id) => `/vehicles/${id}`,
  Customer: (id) => `/customers/${id}`,
  Organization: () => "/settings",
};

export default async function DashboardPage() {
  const session = await requireSession();
  const { counts, reports, latestVehicles, activity, decisions } = await getDashboard(session);
  const stats = [
    { label: "Автомобили", value: counts.vehicles, href: "/vehicles" },
    { label: "Клиенты", value: counts.customers, href: "/customers" },
    { label: "Диагностики", value: counts.inspections, href: "/inspections" },
    { label: "Ждут согласования", value: counts.awaiting, href: "/inspections?status=pending", alert: counts.awaiting > 0 },
  ];
  const total = DECISIONS.reduce((s, d) => s + decisions[d.key].count, 0);

  return (
    <>
      <PageHeader
        title="Главная"
        actions={<LinkButton href="/inspections/new" variant="primary"><Plus className="size-4" aria-hidden />Новая диагностика</LinkButton>}
      />

      <Card className="grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        {stats.map((s, i) => (
          <Link key={s.label} href={s.href}
            className={cn("px-4 py-3.5 hover:bg-canvas sm:px-5", i % 2 === 1 && "border-l border-line", i > 1 && "border-t border-line lg:border-t-0", i === 2 && "lg:border-l", s.alert && "bg-warn-soft/60 hover:bg-warn-soft")}>
            <div className={cn("text-[13px]", s.alert ? "text-warn" : "text-muted")}>{s.label}</div>
            <div className="num mt-0.5 text-[26px] leading-tight font-semibold tracking-[-0.02em]">{s.value}</div>
          </Link>
        ))}
      </Card>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <Card className="overflow-hidden">
            <CardTitle action={<Link href="/inspections" className="text-[13px] text-accent hover:underline">Все диагностики</Link>}>Последние отчёты</CardTitle>
            {reports.length ? <InspectionList rows={reports} /> : (
              <EmptyState icon={ClipboardCheck} title="Отчётов пока нет" text="Опубликуйте первую диагностику — она появится здесь." action={<LinkButton href="/inspections/new">Начать диагностику</LinkButton>} />
            )}
          </Card>
          <Card className="overflow-hidden">
            <CardTitle action={<Link href="/vehicles?sort=created" className="text-[13px] text-accent hover:underline">Все автомобили</Link>}>Недавно добавленные автомобили</CardTitle>
            {latestVehicles.length ? (
              <ul className="divide-y divide-line">
                {latestVehicles.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vehicles/${v.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-canvas sm:px-5">
                      <Plate plate={v.plate} />
                      <span className="min-w-0 flex-1 truncate font-medium">{v.make} {v.model} <span className="font-normal text-faint">{v.year}</span></span>
                      <span className="hidden truncate text-muted sm:block">{v.customer.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Car} title="Автомобилей пока нет" action={<LinkButton href="/vehicles/new">Добавить автомобиль</LinkButton>} />}
          </Card>
        </div>

        <div className="grid gap-4">
          <Card>
            <CardTitle>Решения клиентов</CardTitle>
            {total ? (
              <div className="px-4 py-4 sm:px-5">
                <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-sm" role="img" aria-label={`Всего рекомендаций: ${total}`}>
                  {DECISIONS.filter((d) => decisions[d.key].count).map((d) => (
                    <span key={d.key} title={`${d.label}: ${decisions[d.key].count}`} className={d.color} style={{ flexGrow: decisions[d.key].count }} />
                  ))}
                </div>
                <table className="mt-3 w-full text-[13px]">
                  <caption className="sr-only">Рекомендации по решениям клиентов</caption>
                  <thead className="sr-only"><tr><th>Решение</th><th>Количество</th><th>Сумма</th></tr></thead>
                  <tbody>
                    {DECISIONS.map((d) => (
                      <tr key={d.key}>
                        <th scope="row" className="py-1 pr-2 text-left font-normal">
                          <span className="flex items-center gap-2"><span aria-hidden className={cn("size-2 shrink-0 rounded-[2px]", d.color)} />{d.label}</span>
                        </th>
                        <td className="num py-1 text-right text-faint">{decisions[d.key].count}</td>
                        <td className="num py-1 pl-3 text-right font-medium whitespace-nowrap">{formatMoney(decisions[d.key].sum)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-[12px] text-faint">{countOf(total, ["рекомендация", "рекомендации", "рекомендаций"])} в опубликованных отчётах, суммы предварительные.</p>
              </div>
            ) : <EmptyState icon={UserRound} title="Решений пока нет" text="Они появятся, когда клиенты откроют отчёты." />}
          </Card>

          <Card>
            <CardTitle>Недавняя активность</CardTitle>
            {activity.length ? (
              <ol className="px-4 py-2 sm:px-5">
                {activity.map((a) => {
                  const href = a.action === "inspection.deleted" ? null : activityHref[a.entityType]?.(a.entityId);
                  const body = (
                    <>
                      <span aria-hidden className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", a.actorType === "CLIENT" ? "bg-accent" : "bg-line-strong")} />
                      <span className="min-w-0">
                        <span className="block break-words">{a.summary}</span>
                        <span className="block text-[12px] text-faint">{formatRelative(a.createdAt)}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={a.id}>
                      {href ? <Link href={href} className="flex gap-2.5 rounded-sm py-1.5 hover:text-accent">{body}</Link> : <div className="flex gap-2.5 py-1.5">{body}</div>}
                    </li>
                  );
                })}
              </ol>
            ) : <EmptyState icon={Activity} title="Пока тихо" />}
          </Card>
        </div>
      </div>
    </>
  );
}
