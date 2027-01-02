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

/** Где сейчас машина: только по решениям клиента и отметкам о выполненных работах. */
function Progress({ decided, done }: { decided: boolean; done: boolean }) {
  const steps = [
    { label: "Осмотр", state: "done" },
    { label: "Ваше решение", state: decided || done ? "done" : "now" },
    { label: "Ремонт", state: done ? "done" : decided ? "now" : "next" },
  ] as const;
  return (
    <ol aria-label="Статус обслуживания" className="grid grid-cols-3 px-3 pt-1 pb-4">
      {steps.map((step, index) => (
        <li key={step.label} aria-current={step.state === "now" ? "step" : undefined} className="relative flex flex-col items-center gap-1.5">
          {index > 0 && <span aria-hidden className={cn("absolute top-3 right-[calc(50%+16px)] left-[calc(-50%+16px)] h-0.5 rounded-full", step.state === "next" ? "bg-line-strong/60" : "bg-brand")} />}
          <span aria-hidden className={cn("num grid size-6.5 place-items-center rounded-full border text-[12px] font-semibold",
            step.state === "done" ? "border-accent bg-accent text-white" : step.state === "now" ? "border-accent bg-surface text-accent ring-4 ring-brand/20" : "border-line-strong bg-surface text-faint")}>
            {step.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
          </span>
          <span className={cn("text-[12px]", step.state === "next" ? "text-faint" : "font-medium")}>
            {step.label}<span className="sr-only">{step.state === "done" ? ": пройдено" : step.state === "now" ? ": сейчас" : ": впереди"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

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
      <h2 className="mb-3 flex items-center gap-3 text-[18px] font-semibold tracking-[-0.015em]">
        {title}<span aria-hidden className="h-px flex-1 bg-linear-to-r from-line-strong to-transparent" />
      </h2>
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
  const hasContacts = [shop.phone, shop.whatsapp, shop.address, shop.workingHours, shop.email, shop.website].some(Boolean);
  const sum = (list: typeof recommendations) => list.reduce((s, r) => s + (r.cost ?? 0), 0);
  const approvedSum = sum(recommendations.filter((r) => r.decision === "APPROVED"));
  const totalSum = sum(recommendations);
  const Verdict = VERDICT[verdict.level];
  // Выполненные работы этого отчёта по датам. Всю историю автомобиля по ссылке не раскрываем.
  const works = new Map<string, string[]>();
  for (const d of [...defects].sort((a, b) => (a.recommendation.performedAt?.getTime() ?? 0) - (b.recommendation.performedAt?.getTime() ?? 0))) {
    if (!d.recommendation.performedAt) continue;
    const date = formatDate(d.recommendation.performedAt);
    works.set(date, [...(works.get(date) ?? []), d.title]);
  }

  return (
    <div className={cn("report-backdrop text-[15px]", token && "min-h-dvh sm:py-6")}>
      <div className="mx-auto max-w-[660px]">
      <div className="space-y-6 pb-6">
        <div className="px-2.5 pt-2.5 sm:px-4 sm:pt-0">
          <div className="glass overflow-hidden rounded-2xl shadow-float">
            <header className="flex items-center gap-3 border-b border-line-strong/50 px-4 py-3.5">
              {shop.logoUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={shop.logoUrl} alt="" className="size-12 rounded-xl border border-line bg-white object-contain p-0.5" />
                : <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-linear-to-br from-[#2b3648] to-ink text-[19px] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]">{shop.name.replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "A"}</span>}
              <div className="min-w-0">
                <div className="truncate text-[16px] font-semibold">{shop.name}</div>
                <div className="text-[13px] text-muted">Отчёт о диагностике от {formatDateLong(inspection.date)}</div>
              </div>
            </header>

            <div className="px-4 pt-5">
              <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[36px]">{vehicle.make} {vehicle.model} <span className="font-light text-faint">{vehicle.year}</span></h1>
              <div className="mt-3"><Plate plate={vehicle.plate} size="lg" /></div>
              <dl className="num mt-4 grid grid-cols-2 gap-2 pb-4 text-[14px] sm:grid-cols-3">
                {[
                  { label: "Пробег", value: formatMileage(inspection.mileage) },
                  { label: "Дата", value: formatDate(inspection.date) },
                  ...(inspection.masterName ? [{ label: "Мастер", value: inspection.masterName }] : []),
                ].map((fact) => (
                  <div key={fact.label} className="rounded-lg border border-white bg-white/60 px-3 py-2 shadow-[0_0_0_1px_rgb(199_205_213/0.45)] last:odd:col-span-2 sm:last:odd:col-span-1">
                    <dt className="text-[11px] text-faint">{fact.label}</dt><dd className="font-semibold">{fact.value}</dd>
                  </div>
                ))}
                {vehicle.vin && <div className="col-span-2 px-1 sm:col-span-3"><dt className="text-[11px] text-faint">VIN</dt><dd className="font-medium break-all">{vehicle.vin}</dd></div>}
              </dl>
            </div>

            <div className={cn("mx-3 flex items-start gap-3 rounded-xl px-4 py-4 ring-1 ring-current/10 ring-inset", Verdict.box)}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/80 shadow-card"><Verdict.icon className="size-5.5" strokeWidth={2} aria-hidden /></span>
              <div>
                <h2 className="text-[19px] leading-snug font-semibold">{verdict.title}</h2>
                <p className="text-[13px]">{systemsBreakdown(systems)}</p>
                {report.foundVerdict && <p className="mt-1 text-[13px]">При осмотре {formatDate(inspection.date)}: {report.foundVerdict.toLowerCase()}</p>}
              </div>
            </div>

            <ul aria-label="Состояние систем" className="grid grid-cols-3 gap-1.5 p-3">
              {systems.map((s) => (
                <li key={s.category} className={cn("flex min-h-[64px] flex-col justify-between gap-1 rounded-lg p-2.5 ring-1 ring-white/80 ring-inset", TILE[s.status])}>
                  <span aria-hidden className={cn("size-2.5 rounded-full shadow-[0_0_0_3px_rgb(255_255_255/0.75)]", STATUS_DOT[s.status])} />
                  <span className="text-[12px] leading-[1.25] font-medium hyphens-auto">{CATEGORY_LABELS[s.category]}</span>
                  <span className="sr-only">: {ITEM_STATUS_LABELS[s.status]}</span>
                </li>
              ))}
            </ul>

            {recommendations.length > 0 && <Progress decided={undecided.length === 0} done={open.length === 0} />}
          </div>
        </div>

        {inspection.comment && (
          <Section title="Комментарий мастера">
            <p className="panel px-4 py-3 whitespace-pre-line">{inspection.comment}</p>
          </Section>
        )}

        {defects.length > 0 && (
          <Section title="Что нашли и что советуем">
            <div className="space-y-4">
              {defects.map((d) => {
                const r = d.recommendation;
                return (
                  <article key={d.id} id={`rec-${r.id}`} className="panel scroll-mt-3 overflow-hidden rounded-2xl">
                    <div className="px-4 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {d.fixed ? <FixedBadge /> : <SeverityBadge severity={d.severity} />}
                        <span className="text-[13px] text-faint">{CATEGORY_LABELS[d.category]}</span>
                      </div>
                      <h3 className="mt-2 text-[19px] leading-snug font-semibold tracking-[-0.015em]">{d.title}</h3>
                      {d.description && <p className="mt-1 whitespace-pre-line text-muted">{d.description}</p>}
                    </div>
                    {d.photos.length > 0 && <div className="mt-3 px-2"><PhotoGallery photos={d.photos} title={d.title} /></div>}
                    <div className="px-4 pt-3 pb-4">
                      <div className="chrome relative mb-3 overflow-hidden rounded-xl border border-line py-3 pr-3.5 pl-4.5">
                        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-brand" />
                        <div className="text-[12px] text-faint">Рекомендация</div>
                        <p className="font-medium">{r.text}</p>
                        {r.cost !== null && <p className="num mt-1.5 text-[23px] font-semibold tracking-[-0.02em]">≈ {formatMoney(r.cost)}</p>}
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
              <dl className="panel num mt-3 px-4 py-3.5">
                <div className="flex justify-between gap-3"><dt className="text-muted">Все рекомендованные работы</dt><dd className="whitespace-nowrap">≈ {formatMoney(totalSum)}</dd></div>
                {approvedSum > 0 && <div className="mt-1 flex justify-between gap-3 font-semibold"><dt>Вы согласовали</dt><dd className="whitespace-nowrap">≈ {formatMoney(approvedSum)}</dd></div>}
              </dl>
            )}
          </Section>
        )}

        {systems.some((s) => s.items.length > 0) && (
          <Section title="Проверенные системы">
            <div className="panel divide-y divide-line overflow-hidden">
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

        {works.size > 0 && (
          <Section title="История по этому отчёту">
            <ol className="panel px-4 pt-4">
              {[{ date: formatDate(inspection.date), titles: ["Диагностика проведена"], done: false },
                ...[...works].map(([date, titles]) => ({ date, titles: titles.map((t) => `Выполнено: ${t}`), done: true }))].map((event, index) => (
                <li key={`${index}-${event.date}`} className="group relative flex gap-3 pb-4">
                  <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-px bg-line-strong group-last:hidden" />
                  <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full border", event.done ? "border-ok-dot/50 bg-ok-soft text-ok" : "border-line-strong bg-canvas text-muted")}>
                    {event.done ? <Wrench className="size-3.5" /> : <Check className="size-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <div className="num text-[12px] text-faint">{event.date}</div>
                    {event.titles.map((title) => <div key={title} className="font-medium">{title}</div>)}
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        )}

        <div>
          {hasContacts && (
            <Section title="Связаться с сервисом">
              <div className="panel p-4">
                {(shop.phone || shop.whatsapp) && (
                  <div className="mb-3 flex flex-wrap gap-2">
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
            </Section>
          )}
          <div className="px-4">
            {shop.note && <p className="mt-2 text-[13px] text-faint">{shop.note}</p>}
            <p className="mt-4 text-center text-[12px] text-faint">Заключения в отчёте сделаны специалистом автосервиса. Отчёт подготовлен в AutoReport.</p>
          </div>
        </div>
      </div>

      {token && open.length > 0 && (
        <div className="glass sticky bottom-0 z-10 rounded-t-2xl border-b-0 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-float sm:mx-4">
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
    </div>
  );
}
