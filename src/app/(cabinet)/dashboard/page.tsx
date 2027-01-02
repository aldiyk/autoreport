import { Activity, Car, CheckCheck, ClipboardCheck, Clock3, Plus, UserRound, Users, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InspectionList } from "@/components/inspection-list";
import { Plate } from "@/components/plate";
import { Card, CardTitle, EmptyState, LinkButton, PageHeader, cn } from "@/components/ui";
import { VehicleCard } from "@/components/vehicle-card";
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
  const { counts, reports, latestVehicles, servicedVehicles, activity, decisions } = await getDashboard(session);
  const stats = [
    { label: "Автомобили", value: counts.vehicles, href: "/vehicles", icon: Car, hint: "в базе" },
    { label: "Клиенты", value: counts.customers, href: "/customers", icon: Users, hint: "в базе" },
    { label: "Диагностики", value: counts.inspections, href: "/inspections", icon: ClipboardCheck, hint: "всего, с черновиками" },
    { label: "Ждут согласования", value: counts.awaiting, href: "/inspections?status=pending", icon: Clock3, hint: "отчётов", alert: counts.awaiting > 0 },
    { label: "Ждут выполнения", value: decisions.approved.count, href: "/vehicles?filter=approved", icon: Wrench, hint: "согласованных работ" },
    { label: "Выполнено работ", value: counts.works, href: "/history", icon: CheckCheck, hint: "за всё время" },
  ];
  const total = DECISIONS.reduce((s, d) => s + decisions[d.key].count, 0);

  return (
    <>
      <PageHeader
        title="Главная"
        actions={<LinkButton href="/inspections/new" variant="primary" className="md:hidden"><Plus className="size-4" aria-hidden />Новая диагностика</LinkButton>}
      />

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {stats.map(({ label, value, href, icon: Icon, hint, alert }) => (
          <li key={label}>
            <Link href={href} className={cn("panel lift flex h-full flex-col px-3.5 py-3", alert && "border-warn-dot/50 bg-warn-soft")}>
              <span className={cn("chrome grid size-8 place-items-center rounded-lg border border-line-strong/70", alert ? "text-warn" : "text-accent")}>
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="num mt-2.5 text-[28px] leading-none font-semibold tracking-[-0.025em]">{value}</span>
              <span className={cn("mt-1.5 text-[13px] leading-tight font-medium", alert && "text-warn")}>{label}</span>
              <span className={cn("text-[12px]", alert ? "text-warn" : "text-faint")}>{hint}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <Card className="overflow-hidden">
            <CardTitle action={<Link href="/inspections" className="text-[13px] text-accent hover:underline">Все диагностики</Link>}>Последние отчёты</CardTitle>
            {reports.length ? <InspectionList rows={reports} /> : (
              <EmptyState icon={ClipboardCheck} title="Отчётов пока нет" text="Опубликуйте первую диагностику — она появится здесь." action={<LinkButton href="/inspections/new">Начать диагностику</LinkButton>} />
            )}
          </Card>

          <section aria-labelledby="serviced">
            <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
              <h2 id="serviced" className="text-[15px] font-semibold">Последние обслуженные автомобили</h2>
              <Link href="/vehicles" className="shrink-0 text-[13px] text-accent hover:underline">Все автомобили</Link>
            </div>
            {servicedVehicles.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {servicedVehicles.map((v) => <li key={v.id}><VehicleCard vehicle={v} /></li>)}
              </ul>
            ) : <Card><EmptyState icon={Car} title="Визитов ещё не было" action={<LinkButton href="/vehicles/new">Добавить автомобиль</LinkButton>} /></Card>}
          </section>
        </div>

        <div className="grid min-w-0 gap-4">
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

          <Card className="overflow-hidden">
            <CardTitle action={<Link href="/vehicles?sort=created" className="text-[13px] text-accent hover:underline">Все</Link>}>Недавно добавленные</CardTitle>
            {latestVehicles.length ? (
              <ul className="divide-y divide-line">
                {latestVehicles.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vehicles/${v.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-canvas sm:px-5">
                      <Plate plate={v.plate} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{v.make} {v.model}</span>
                        <span className="block truncate text-[12px] text-faint">{v.customer.name}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Car} title="Автомобилей пока нет" />}
          </Card>
        </div>
      </div>
    </>
  );
}
