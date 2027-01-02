import { CalendarDays, ClipboardCheck, ClipboardPlus, MessageCircle, Pencil, Phone, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plate } from "@/components/plate";
import { DecisionBadge, DoneBadge, InspectionBadge, SeverityBadge } from "@/components/status";
import { SystemStrip } from "@/components/system-strip";
import { Card, CardTitle, Detail, EmptyState, LinkButton, PageHeader, buttonClass, cn } from "@/components/ui";
import { countOf, formatDate, formatDateTime, formatMileage, formatMoney, formatPhone, formatPlate } from "@/lib/format";
import { currentState } from "@/lib/report";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { getVehicleCard } from "@/server/services/vehicles";

export const metadata: Metadata = { title: "Карточка автомобиля" };

const TABS = { recommended: "Рекомендованные", approved: "Согласованные", done: "Выполненные", inspections: "Диагностики", visits: "Все посещения" } as const;
type Tab = keyof typeof TABS;
type CardData = Awaited<ReturnType<typeof getVehicleCard>>;
type Rec = CardData["recommendations"][number];

function RecommendationRow({ rec }: { rec: Rec }) {
  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <div className="font-medium">{rec.defect.title}</div>
          <div className="text-muted">{rec.text}</div>
        </div>
        {rec.estimatedCost !== null && <div className="num font-medium whitespace-nowrap">{formatMoney(rec.estimatedCost)}</div>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <DecisionBadge decision={rec.decision} />
        {rec.workItem && <DoneBadge />}
        <SeverityBadge severity={rec.defect.severity} />
        <span className="num text-[12px] text-faint">
          <Link href={`/inspections/${rec.inspection.id}`} className="underline-offset-2 hover:underline">Отчёт №{rec.inspection.number} от {formatDate(rec.inspection.date)}</Link>
          {rec.decidedAt && `. Решение: ${formatDateTime(rec.decidedAt)}`}
          {rec.workItem && `. Выполнено ${formatDate(rec.workItem.workOrder.performedAt)}`}
        </span>
      </div>
    </li>
  );
}

function RecommendationList({ items }: { items: Rec[] }) {
  return <ul className="divide-y divide-line">{items.map((r) => <RecommendationRow key={r.id} rec={r} />)}</ul>;
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="list-head border-t border-line px-4 py-1.5 first:border-t-0 sm:px-5">{children}</h3>;
}

function WorkOrderList({ orders }: { orders: CardData["workOrders"] }) {
  return (
    <ul className="divide-y divide-line">
      {orders.map((order) => {
        const total = order.items.reduce((s, i) => s + (i.cost ?? 0), 0);
        return (
          <li key={order.id} className="px-4 py-3 sm:px-5">
            <div className="num flex flex-wrap justify-between gap-x-4">
              <span className="font-semibold">{formatDate(order.performedAt)}</span>
              <span className="text-muted">{formatMileage(order.mileage)}{total > 0 && `, ${formatMoney(total)}`}</span>
            </div>
            <ul className="mt-2 space-y-2">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-2">
                  <Wrench className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />
                  <span className="min-w-0">
                    <span className="block">{item.title}</span>
                    {item.parts && <span className="block text-[13px] text-muted">Детали: {item.parts}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {order.comment && <p className="mt-2 text-[13px] text-muted">{order.comment}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function InspectionRows({ inspections, recommendations }: { inspections: CardData["inspections"]; recommendations: Rec[] }) {
  return (
    <ul className="divide-y divide-line">
      {inspections.map((i) => (
        <li key={i.id}>
          <Link href={`/inspections/${i.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-canvas sm:px-5">
            <span className="num min-w-0">
              <span className="block font-medium">№{i.number} от {formatDate(i.date)}</span>
              <span className="block text-[12px] text-faint">{formatMileage(i.mileage)}, мастер {i.masterName}</span>
            </span>
            <SystemStrip systems={currentState(i.items, i.defects).systems} className="order-last max-w-48 sm:order-none sm:ml-auto" />
            <span className="ml-auto sm:ml-0">
              <InspectionBadge status={i.status} recommendations={recommendations.filter((r) => r.inspection.id === i.id)} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** В хронологии сохраняется то, что нашли в тот день, и отдельно — что стало после работ. */
function inspectionText({ found, verdict }: ReturnType<typeof currentState>) {
  return found ? `${found}. Сейчас: ${verdict.title.toLowerCase()}` : verdict.title;
}

function Visits({ inspections, workOrders }: Pick<CardData, "inspections" | "workOrders">) {
  const visits = [
    ...inspections.map((i) => ({
      id: i.id, at: i.date, mileage: i.mileage, href: `/inspections/${i.id}`, icon: ClipboardCheck,
      title: `Диагностика №${i.number}${i.status === "DRAFT" ? " (черновик)" : ""}`,
      text: inspectionText(currentState(i.items, i.defects)),
    })),
    ...workOrders.map((w) => ({
      id: w.id, at: w.performedAt, mileage: w.mileage, href: null, icon: Wrench,
      title: `Выполнены работы: ${countOf(w.items.length, ["позиция", "позиции", "позиций"])}`,
      text: w.items.map((i) => i.title).join(", "),
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return (
    <ol className="px-4 py-3 sm:px-5">
      {visits.map(({ id, at, mileage, href, icon: Icon, title, text }, index) => (
        <li key={id} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line bg-canvas"><Icon className="size-3.5 text-muted" aria-hidden /></span>
            {index < visits.length - 1 && <span aria-hidden className="w-px flex-1 bg-line" />}
          </div>
          <div className="min-w-0 pb-4">
            <div className="num text-[12px] text-faint">{formatDate(at)}, {formatMileage(mileage)}</div>
            {href ? <Link href={href} className="font-medium hover:text-accent">{title}</Link> : <div className="font-medium">{title}</div>}
            <div className="text-[13px] text-muted">{text}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default async function VehiclePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const { vehicle, inspections, recommendations, workOrders } = await found(getVehicleCard(session, id));
  const open = recommendations.filter((r) => !r.workItem);
  const approved = recommendations.filter((r) => r.decision === "APPROVED");
  const last = inspections[0];
  const lastState = last && currentState(last.items, last.defects);
  const requested = (await searchParams).tab;
  const tab: Tab = requested && requested in TABS ? (requested as Tab) : "recommended";
  const counts: Record<Tab, number> = {
    recommended: recommendations.length, approved: approved.length,
    done: workOrders.reduce((s, w) => s + w.items.length, 0), inspections: inspections.length, visits: inspections.length + workOrders.length,
  };
  const openSum = open.reduce((s, r) => s + (r.estimatedCost ?? 0), 0);
  const phone = vehicle.customer.phone;

  return (
    <>
      <PageHeader
        title={`${vehicle.make} ${vehicle.model}`}
        meta={<Plate plate={vehicle.plate} size="md" />}
        back={{ href: "/vehicles", label: "Автомобили" }}
        actions={
          <>
            <LinkButton href={`/vehicles/${id}/edit`}><Pencil className="size-4" aria-hidden />Изменить</LinkButton>
            <LinkButton href={`/vehicles/${id}/complete`}><Wrench className="size-4" aria-hidden />Отметить работы</LinkButton>
            <LinkButton href={`/inspections/new?vehicle=${id}`} variant="primary"><ClipboardPlus className="size-4" aria-hidden />Новая диагностика</LinkButton>
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="grid gap-4">
          <Card>
            <CardTitle>Автомобиль</CardTitle>
            <dl className="divide-y divide-line px-4 sm:px-5">
              <Detail label="Госномер"><span className="num">{formatPlate(vehicle.plate)}</span></Detail>
              <Detail label="Год выпуска"><span className="num">{vehicle.year}</span></Detail>
              <Detail label="VIN"><span className="num text-[13px]">{vehicle.vin ?? "не указан"}</span></Detail>
              <Detail label="Последний пробег"><span className="num">{formatMileage(vehicle.mileage)}</span></Detail>
              <Detail label="Последний визит"><span className="num">{vehicle.lastVisitAt ? formatDate(vehicle.lastVisitAt) : "не было"}</span></Detail>
            </dl>
          </Card>
          <Card>
            <CardTitle>Владелец</CardTitle>
            <div className="px-4 py-3 sm:px-5">
              <Link href={`/customers/${vehicle.customerId}`} className="font-medium hover:text-accent">{vehicle.customer.name}</Link>
              <div className="num text-muted">{formatPhone(phone)}</div>
              <div className="mt-3 flex gap-2">
                <a href={`tel:${phone}`} className={buttonClass("secondary", "md", "flex-1")}><Phone className="size-4" aria-hidden />Позвонить</a>
                <a href={`https://wa.me/${phone.slice(1)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md", "flex-1")}>
                  <MessageCircle className="size-4 text-ok-dot" aria-hidden />WhatsApp
                </a>
              </div>
            </div>
          </Card>
          <Card>
            <CardTitle action={last && <Link href={`/inspections/${last.id}`} className="text-[13px] text-accent hover:underline">Открыть</Link>}>Последняя диагностика</CardTitle>
            {last ? (
              <div className="px-4 py-3 sm:px-5">
                <div className="num font-medium">№{last.number} от {formatDate(last.date)}</div>
                <div className="text-muted">{lastState!.verdict.title}. Мастер {last.masterName}.</div>
                <SystemStrip systems={lastState!.systems} className="mt-3" />
              </div>
            ) : <p className="px-4 py-3 text-muted sm:px-5">Диагностик ещё не было.</p>}
          </Card>
        </div>

        <div className="grid min-w-0 gap-4">
          {open.length > 0 && (
            <Link href={`/vehicles/${id}?tab=recommended`} scroll={false} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn-dot/40 bg-warn-soft px-4 py-3 sm:px-5">
              <span className="font-medium text-warn">Ещё не выполнено: {countOf(open.length, ["рекомендация", "рекомендации", "рекомендаций"])}</span>
              {openSum > 0 && <span className="num text-warn">предварительно {formatMoney(openSum)}</span>}
            </Link>
          )}
          <Card className="overflow-hidden">
            <nav aria-label="Разделы карточки" className="flex gap-1 overflow-x-auto border-b border-line bg-[#f7f8fa] p-1.5 md:flex-wrap">
              {(Object.keys(TABS) as Tab[]).map((key) => (
                <Link key={key} href={`/vehicles/${id}?tab=${key}`} scroll={false} replace aria-current={tab === key ? "page" : undefined}
                  className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] transition-colors",
                    tab === key ? "bg-surface font-semibold shadow-[0_0_0_1px_var(--color-line),0_4px_10px_-8px_rgb(24_33_47/0.5)]" : "text-muted hover:bg-white/70 hover:text-ink")}>
                  {TABS[key]}<span className="num text-faint">{counts[key]}</span>
                </Link>
              ))}
            </nav>

            {tab === "recommended" && (recommendations.length ? (
              <div>
                {open.length > 0 && <><GroupTitle>Ещё не выполнены</GroupTitle><RecommendationList items={open} /></>}
                {recommendations.length > open.length && <><GroupTitle>Уже выполнены</GroupTitle><RecommendationList items={recommendations.filter((r) => r.workItem)} /></>}
              </div>
            ) : <EmptyState icon={ClipboardCheck} title="Рекомендаций нет" text="Они появятся после публикации диагностики с неисправностями." />)}

            {tab === "approved" && (approved.length ? <RecommendationList items={approved} />
              : <EmptyState icon={ClipboardCheck} title="Согласованных работ нет" text="Здесь будет то, на что клиент дал согласие." />)}

            {tab === "done" && (workOrders.length ? <WorkOrderList orders={workOrders} />
              : <EmptyState icon={Wrench} title="Выполненных работ нет" text="Отметьте работы после ремонта." action={<LinkButton href={`/vehicles/${id}/complete`}>Отметить работы</LinkButton>} />)}

            {tab === "inspections" && (inspections.length ? <InspectionRows inspections={inspections} recommendations={recommendations} />
              : <EmptyState icon={ClipboardCheck} title="Диагностик ещё не было" action={<LinkButton href={`/inspections/new?vehicle=${id}`} variant="primary">Начать диагностику</LinkButton>} />)}

            {tab === "visits" && (counts.visits ? <Visits inspections={inspections} workOrders={workOrders} />
              : <EmptyState icon={CalendarDays} title="Посещений ещё не было" />)}
          </Card>
        </div>
      </div>
    </>
  );
}
