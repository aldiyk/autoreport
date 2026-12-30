import { AlertTriangle, Check, ChevronDown, CircleHelp, Clock, MapPin, MessageCircle, Phone, Wrench } from "lucide-react";
import type { ItemStatus } from "@/generated/prisma/enums";
import { formatDate, formatDateLong, formatDateTime, formatMileage, formatMoney, formatPhone } from "@/lib/format";
import { CATEGORY_LABELS, ITEM_STATUS_LABELS } from "@/lib/labels";
import { systemsBreakdown, type ReportData, type VerdictLevel } from "@/lib/report";
import { Plate } from "../plate";
import { FixedBadge, ItemStatusBadge, SeverityBadge } from "../status";
import { STATUS_DOT } from "../system-strip";
import { buttonClass, cn } from "../ui/styles";
import { DecisionButtons } from "./decision-buttons";
import { PhotoGallery } from "./photo-gallery";

const VERDICT: Record<VerdictLevel, { box: string; icon: typeof Check }> = {
  ok: { box: "bg-ok-soft text-ok", icon: Check },
  attention: { box: "bg-warn-soft text-warn", icon: AlertTriangle },
  repair: { box: "bg-bad-soft text-bad", icon: Wrench },
  unchecked: { box: "bg-sunken text-muted", icon: CircleHelp },
};
const TILE: Record<ItemStatus, string> = {
  OK: "bg-ok-soft", ATTENTION: "bg-warn-soft", REPAIR: "bg-bad-soft", NOT_CHECKED: "bg-sunken",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-4">
      <h2 className="mb-2.5 text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

/** Отчёт для клиента. Без token это предпросмотр: кнопки решения выключены. */
export function ReportView({ report, token }: { report: ReportData; token?: string }) {
  const { shop, vehicle, inspection, verdict, systems, defects } = report;
  const recommendations = defects.map((d) => d.recommendation);
  const open = recommendations.filter((r) => !r.performedAt);
  const undecided = open.filter((r) => !r.decision);
  const sum = (list: typeof recommendations) => list.reduce((s, r) => s + (r.cost ?? 0), 0);
  const approvedSum = sum(recommendations.filter((r) => r.decision === "APPROVED"));
  const totalSum = sum(recommendations);
  const Verdict = VERDICT[verdict.level];

  return (
    <div className={cn("mx-auto max-w-[640px] bg-canvas text-[15px]", token && "min-h-dvh sm:py-6")}>
      <div className="space-y-5 pb-6">
        <div className="bg-surface sm:overflow-hidden sm:rounded-2xl sm:border sm:border-line">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3.5">
            {shop.logoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={shop.logoUrl} alt="" className="size-11 rounded-lg object-contain" />
              : <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-lg bg-ink text-[18px] font-semibold text-white">{shop.name.replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "A"}</span>}
            <div className="min-w-0">
              <div className="truncate text-[16px] font-semibold">{shop.name}</div>
              <div className="text-[13px] text-muted">Отчёт о диагностике от {formatDateLong(inspection.date)}</div>
            </div>
          </header>

          <div className="px-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em]">{vehicle.make} {vehicle.model} <span className="font-normal text-faint">{vehicle.year}</span></h1>
              <Plate plate={vehicle.plate} size="lg" />
            </div>
            <dl className="num mt-3 grid grid-cols-2 gap-x-4 gap-y-2 pb-4 text-[14px] sm:grid-cols-3">
              <div><dt className="text-[12px] text-faint">Пробег</dt><dd className="font-medium">{formatMileage(inspection.mileage)}</dd></div>
              <div><dt className="text-[12px] text-faint">Дата</dt><dd className="font-medium">{formatDate(inspection.date)}</dd></div>
              {inspection.masterName && <div><dt className="text-[12px] text-faint">Мастер</dt><dd className="font-medium">{inspection.masterName}</dd></div>}
              {vehicle.vin && <div className="col-span-2 sm:col-span-3"><dt className="text-[12px] text-faint">VIN</dt><dd className="font-medium break-all">{vehicle.vin}</dd></div>}
            </dl>
          </div>

          <div className={cn("flex items-start gap-3 px-4 py-4", Verdict.box)}>
            <Verdict.icon className="mt-0.5 size-6 shrink-0" strokeWidth={2} aria-hidden />
            <div>
              <h2 className="text-[19px] leading-snug font-semibold">{verdict.title}</h2>
              <p className="text-[13px]">{systemsBreakdown(systems)}</p>
              {report.foundVerdict && <p className="mt-1 text-[13px]">При осмотре {formatDate(inspection.date)}: {report.foundVerdict.toLowerCase()}</p>}
            </div>
          </div>

          <ul aria-label="Состояние систем" className="grid grid-cols-3 gap-1 p-1">
            {systems.map((s) => (
              <li key={s.category} className={cn("flex min-h-[62px] flex-col justify-between gap-1 rounded-md p-2", TILE[s.status])}>
                <span aria-hidden className={cn("h-1 w-6 rounded-full", STATUS_DOT[s.status])} />
                <span className="text-[12px] leading-[1.25] font-medium hyphens-auto">{CATEGORY_LABELS[s.category]}</span>
                <span className="sr-only">: {ITEM_STATUS_LABELS[s.status]}</span>
              </li>
            ))}
          </ul>
        </div>

        {inspection.comment && (
          <Section title="Комментарий мастера">
            <p className="rounded-xl border border-line bg-surface px-4 py-3 whitespace-pre-line">{inspection.comment}</p>
          </Section>
        )}

        {defects.length > 0 && (
          <Section title="Что нашли и что советуем">
            <div className="space-y-3">
              {defects.map((d) => {
                const r = d.recommendation;
                return (
                  <article key={d.id} id={`rec-${r.id}`} className="scroll-mt-3 overflow-hidden rounded-xl border border-line bg-surface">
                    <div className="px-4 pt-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {d.fixed ? <FixedBadge /> : <SeverityBadge severity={d.severity} />}
                        <span className="text-[13px] text-faint">{CATEGORY_LABELS[d.category]}</span>
                      </div>
                      <h3 className="mt-1.5 text-[18px] leading-snug font-semibold">{d.title}</h3>
                      {d.description && <p className="mt-1 whitespace-pre-line text-muted">{d.description}</p>}
                    </div>
                    {d.photos.length > 0 && <div className="mt-3 px-1.5"><PhotoGallery photos={d.photos} title={d.title} /></div>}
                    <div className="px-4 pt-3 pb-4">
                      <div className="mb-3 border-l-[3px] border-accent pl-3">
                        <div className="text-[12px] text-faint">Рекомендация</div>
                        <p className="font-medium">{r.text}</p>
                        {r.cost !== null && <p className="num mt-1 text-[20px] font-semibold tracking-[-0.01em]">≈ {formatMoney(r.cost)}</p>}
                      </div>
                      <DecisionButtons token={token} recommendationId={r.id} decision={r.decision}
                        decidedAt={r.decidedAt ? formatDateTime(r.decidedAt) : null}
                        performedAt={r.performedAt ? formatDate(r.performedAt) : null} />
                    </div>
                  </article>
                );
              })}
            </div>
            {report.showPrices && totalSum > 0 && (
              <dl className="num mt-3 rounded-xl border border-line bg-surface px-4 py-3">
                <div className="flex justify-between gap-3"><dt className="text-muted">Все рекомендованные работы</dt><dd className="whitespace-nowrap">≈ {formatMoney(totalSum)}</dd></div>
                {approvedSum > 0 && <div className="mt-1 flex justify-between gap-3 font-semibold"><dt>Вы согласовали</dt><dd className="whitespace-nowrap">≈ {formatMoney(approvedSum)}</dd></div>}
              </dl>
            )}
          </Section>
        )}

        {systems.some((s) => s.items.length > 0) && (
          <Section title="Проверенные системы">
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {systems.filter((s) => s.items.length > 0).map((s) => (
                <details key={s.category} className="group">
                  <summary className="flex min-h-12 list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                    <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", STATUS_DOT[s.status])} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{CATEGORY_LABELS[s.category]}</span>
                      <span className="num block text-[12px] text-faint">{ITEM_STATUS_LABELS[s.status]}{s.fixedAt && `, устранено ${formatDate(s.fixedAt)}`}, проверено {s.checked} из {s.total}</span>
                    </span>
                    <ChevronDown className="size-4 text-faint transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="divide-y divide-line border-t border-line bg-canvas px-4">
                    {s.items.map((item) => (
                      <li key={item.name} className="flex items-center justify-between gap-3 py-2 text-[14px]">
                        <span>{item.name}</span>
                        {item.fixed ? <FixedBadge /> : <ItemStatusBadge status={item.status} />}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </Section>
        )}

        <Section title="Связаться с сервисом">
          <div className="rounded-xl border border-line bg-surface p-4">
            {(shop.phone || shop.whatsapp) && (
              <div className="mb-3 flex gap-2">
                {shop.phone && <a href={`tel:${shop.phone}`} className={buttonClass("secondary", "lg", "flex-1")}><Phone className="size-4" aria-hidden />Позвонить</a>}
                {shop.whatsapp && <a href={`https://wa.me/${shop.whatsapp.slice(1)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "lg", "flex-1")}><MessageCircle className="size-4 text-ok-dot" aria-hidden />WhatsApp</a>}
              </div>
            )}
            <ul className="space-y-1.5 text-[14px] text-muted">
              {shop.phone && <li className="num flex gap-2"><Phone className="mt-1 size-3.5 shrink-0" aria-hidden />{formatPhone(shop.phone)}</li>}
              {shop.address && <li className="flex gap-2"><MapPin className="mt-1 size-3.5 shrink-0" aria-hidden />{shop.address}</li>}
              {shop.workingHours && <li className="flex gap-2"><Clock className="mt-1 size-3.5 shrink-0" aria-hidden />{shop.workingHours}</li>}
              {(shop.email || shop.website) && <li className="pl-5.5 break-words">{[shop.email, shop.website].filter(Boolean).join(", ")}</li>}
            </ul>
          </div>
          {shop.note && <p className="mt-2 text-[13px] text-faint">{shop.note}</p>}
          <p className="mt-4 text-center text-[12px] text-faint">Заключения в отчёте сделаны специалистом автосервиса. Отчёт подготовлен в AutoReport.</p>
        </Section>
      </div>

      {token && open.length > 0 && (
        <div className="sticky bottom-0 z-10 border-t border-line bg-surface/95 px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] backdrop-blur sm:rounded-t-2xl sm:border-x">
          <div className="flex items-center justify-between gap-3">
            <div className="num min-w-0 text-[13px]">
              <div className="font-semibold">{undecided.length ? `Ждут решения: ${undecided.length} из ${open.length}` : "Все решения приняты"}</div>
              <div className="text-muted">
                {report.showPrices && approvedSum > 0 ? `Согласовано на ≈ ${formatMoney(approvedSum)}` : undecided.length ? "Выберите ответ по каждой работе" : "Сервис видит ваши ответы"}
              </div>
            </div>
            {undecided[0] && <a href={`#rec-${undecided[0].id}`} className={buttonClass("primary", "lg")}>Ответить</a>}
          </div>
        </div>
      )}
    </div>
  );
}
