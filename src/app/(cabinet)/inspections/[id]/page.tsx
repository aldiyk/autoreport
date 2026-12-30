import { CheckCircle2, Eye, Link2Off, PenLine, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { ConfirmButton } from "@/components/confirm-button";
import { Stepper } from "@/components/inspection/stepper";
import { Plate } from "@/components/plate";
import { SharePanel } from "@/components/share-panel";
import { DecisionBadge, DoneBadge, InspectionBadge, SeverityBadge } from "@/components/status";
import { SystemStrip } from "@/components/system-strip";
import { Card, CardTitle, Detail, LinkButton, PageHeader } from "@/components/ui";
import { formatDate, formatDateTime, formatMileage, formatMoney, formatPhone, formatPlate } from "@/lib/format";
import { DECISION_LABELS, SEVERITY_RANK } from "@/lib/labels";
import { currentState } from "@/lib/report";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { publicReportUrl } from "@/server/public-url";
import { getInspection } from "@/server/services/inspections";
import { regenerateLink, unpublish } from "../actions";

export const metadata: Metadata = { title: "Отчёт" };

export default async function InspectionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ published?: string }> }) {
  const session = await requireSession();
  const inspection = await found(getInspection(session, (await params).id));
  if (inspection.status === "DRAFT") redirect(`/inspections/${inspection.id}/edit`);
  const justPublished = (await searchParams).published === "1";
  const { vehicle, id } = inspection;
  const customer = vehicle.customer;
  const url = await publicReportUrl(inspection.publicToken!);
  const message = `Здравствуйте, ${customer.name}! Отчёт о диагностике ${vehicle.make} ${vehicle.model} (${formatPlate(vehicle.plate)}) от «${session.orgName}»: ${url}`;
  const whatsapp = `https://wa.me/${customer.phone.slice(1)}?text=${encodeURIComponent(message)}`;

  const rows = [...inspection.defects]
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
    .flatMap((d) => (d.recommendation ? [{ defect: d, rec: d.recommendation }] : []));
  const recommendations = rows.map((r) => r.rec);
  const sum = (list: typeof recommendations) => list.reduce((s, r) => s + (r.estimatedCost ?? 0), 0);
  const approved = recommendations.filter((r) => r.decision === "APPROVED");
  const changeable = recommendations.every((r) => !r.approvals.length && !r.workItem);
  const state = currentState(inspection.items, inspection.defects);

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title={`Отчёт №${inspection.number}`}
        meta={<><Plate plate={vehicle.plate} /><InspectionBadge status="PUBLISHED" recommendations={recommendations} /></>}
        description={`${vehicle.make} ${vehicle.model}, ${customer.name}`}
        back={{ href: "/inspections", label: "Диагностики" }}
        actions={recommendations.some((r) => !r.workItem) && (
          <LinkButton href={`/vehicles/${vehicle.id}/complete`} variant="primary"><Wrench className="size-4" aria-hidden />Отметить выполненные работы</LinkButton>
        )}
      />
      {justPublished && (
        <>
          <Stepper current="publish" />
          <div role="status" className="mb-4 flex gap-3 rounded-xl border border-ok-dot/40 bg-ok-soft px-4 py-3 text-ok">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div><div className="font-semibold">Отчёт опубликован</div><div>Отправьте ссылку клиенту. Регистрироваться ему не нужно.</div></div>
          </div>
        </>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <Card className="p-4 sm:p-5">
            <SharePanel url={url} whatsappUrl={whatsapp} />
            <p className="mt-3 flex items-center gap-1.5 text-[13px] text-faint">
              <Eye className="size-3.5" aria-hidden />
              {inspection.viewedAt ? `Клиент открыл отчёт ${formatDateTime(inspection.viewedAt)}` : "Клиент ещё не открывал отчёт"}
            </p>
          </Card>

          <Card className="overflow-hidden">
            <CardTitle action={sum(approved) > 0 && <span className="num text-[13px] font-medium">Согласовано на {formatMoney(sum(approved))}</span>}>Решения клиента</CardTitle>
            {rows.length ? (
              <ul className="divide-y divide-line">
                {rows.map(({ defect, rec }) => (
                  <li key={rec.id} className="px-4 py-3 sm:px-5" data-testid="decision-row">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <div className="font-medium">{defect.title}</div>
                        <div className="text-muted">{rec.text}</div>
                      </div>
                      {rec.estimatedCost !== null && <span className="num font-medium whitespace-nowrap">{formatMoney(rec.estimatedCost)}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <DecisionBadge decision={rec.decision} />
                      {rec.workItem && <DoneBadge />}
                      <SeverityBadge severity={defect.severity} />
                      <span className="num text-[12px] text-faint">
                        {rec.decidedAt && `Решение ${formatDateTime(rec.decidedAt)}`}
                        {rec.workItem && `${rec.decidedAt ? ". " : ""}Выполнено ${formatDate(rec.workItem.workOrder.performedAt)}`}
                      </span>
                    </div>
                    {rec.approvals.length > 1 && (
                      <details className="mt-1.5 text-[12px] text-faint">
                        <summary>Как менялось решение</summary>
                        <ul className="num mt-1">
                          {rec.approvals.map((a) => <li key={a.id}>{formatDateTime(a.createdAt)}: {DECISION_LABELS[a.decision].toLowerCase()}</li>)}
                        </ul>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-4 text-muted sm:px-5">В отчёте нет рекомендаций, согласовывать нечего.</p>}
          </Card>
        </div>

        <div className="grid gap-4">
          <Card>
            <CardTitle>Диагностика</CardTitle>
            <div className="px-4 pt-3 sm:px-5">
              <div className="font-medium">{state.verdict.title}</div>
              <SystemStrip systems={state.systems} className="mt-2" />
              {state.found && <p className="num mt-2 text-[12px] text-faint">При осмотре: {state.found.toLowerCase()}</p>}
            </div>
            <dl className="mt-2 divide-y divide-line px-4 pb-1 sm:px-5">
              <Detail label="Дата"><span className="num">{formatDate(inspection.date)}</span></Detail>
              <Detail label="Пробег"><span className="num">{formatMileage(inspection.mileage)}</span></Detail>
              <Detail label="Мастер">{inspection.masterName}</Detail>
              <Detail label="Клиент"><Link href={`/customers/${customer.id}`} className="hover:text-accent">{customer.name}</Link></Detail>
              <Detail label="Телефон"><a href={`tel:${customer.phone}`} className="num hover:text-accent">{formatPhone(customer.phone)}</a></Detail>
              <Detail label="Автомобиль"><Link href={`/vehicles/${vehicle.id}`} className="hover:text-accent">Открыть карточку</Link></Detail>
            </dl>
            {inspection.comment && <p className="border-t border-line px-4 py-3 text-muted sm:px-5">{inspection.comment}</p>}
          </Card>
          <Card className="grid gap-2 p-4">
            {changeable && (
              <ConfirmButton action={unpublish.bind(null, id)} title="Вернуть в черновик?" text="Пока вы редактируете, клиент не сможет открыть ссылку. После повторной публикации она заработает снова." confirmLabel="Вернуть">
                <PenLine className="size-4" aria-hidden />Вернуть в черновик
              </ConfirmButton>
            )}
            <ConfirmButton action={regenerateLink.bind(null, id)} title="Заменить ссылку?" text="Старая ссылка сразу перестанет открываться. Клиенту нужно будет отправить новую." confirmLabel="Заменить">
              <Link2Off className="size-4" aria-hidden />Заменить ссылку
            </ConfirmButton>
          </Card>
        </div>
      </div>
    </>
  );
}
