import { AlertTriangle, ChevronRight, Info, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { ChecksEditor } from "@/components/inspection/checks-editor";
import { DefectsEditor } from "@/components/inspection/defects-editor";
import { InfoForm } from "@/components/inspection/info-form";
import { Stepper, type StepKey } from "@/components/inspection/stepper";
import { Plate } from "@/components/plate";
import { ReportView } from "@/components/report/report-view";
import { Card, LinkButton, PageHeader } from "@/components/ui";
import { todayISO, toDateInput } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/labels";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { getInspection, type FullInspection } from "@/server/services/inspections";
import { getOrganization } from "@/server/services/organization";
import { buildReport } from "@/server/services/report-builder";
import { deleteDraft, publish, updateInfo } from "../../actions";
import { PublishButton } from "./publish-button";

export const metadata: Metadata = { title: "Диагностика" };

const EDIT_STEPS = ["info", "checks", "defects", "preview"] as const;

/** Подсказки перед публикацией. Только напоминают — решает мастер. */
function reviewNotes(inspection: FullInspection) {
  const notes: string[] = [];
  const described = new Set(inspection.defects.map((d) => d.category));
  const flagged = [...new Set(inspection.items.filter((i) => i.status === "REPAIR" || i.status === "ATTENTION").map((i) => i.category))];
  for (const category of flagged.filter((c) => !described.has(c)))
    notes.push(`«${CATEGORY_LABELS[category]}»: есть замечания, но неисправность не описана`);
  const noPhoto = inspection.defects.filter((d) => !d.attachments.length).length;
  if (noPhoto) notes.push(`Без фотографий: ${noPhoto}. С фото клиенту проще принять решение`);
  const unchecked = inspection.items.filter((i) => i.status === "NOT_CHECKED").length;
  if (unchecked) notes.push(`Не проверено пунктов: ${unchecked}. Клиент увидит это в отчёте`);
  return notes;
}

export default async function EditInspectionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const session = await requireSession();
  const inspection = await found(getInspection(session, (await params).id));
  if (inspection.status === "PUBLISHED") redirect(`/inspections/${inspection.id}`);
  const requested = (await searchParams).step;
  const step: StepKey = EDIT_STEPS.find((s) => s === requested) ?? "checks";
  const { vehicle, id } = inspection;
  const organization = step === "preview" ? await getOrganization(session) : null;

  return (
    <div className={step === "info" ? "mx-auto max-w-3xl" : undefined}>
      <PageHeader
        title={`Диагностика №${inspection.number}`}
        meta={<Plate plate={vehicle.plate} />}
        description={`${vehicle.make} ${vehicle.model}, ${vehicle.customer.name}. Черновик сохраняется сам.`}
        back={{ href: "/inspections", label: "Диагностики" }}
        actions={
          <ConfirmButton action={deleteDraft.bind(null, id)} title="Удалить черновик?" text="Отметки, неисправности и фотографии этой диагностики будут удалены." confirmLabel="Удалить" variant="danger">
            <Trash2 className="size-4" aria-hidden />Удалить черновик
          </ConfirmButton>
        }
      />
      <Stepper current={step} inspectionId={id} />

      {step === "info" && (
        <Card className="p-4 sm:p-6">
          <InfoForm action={updateInfo.bind(null, id)} today={todayISO()} submitLabel="Сохранить и продолжить"
            defaults={{ date: toDateInput(inspection.date), mileage: inspection.mileage, masterName: inspection.masterName, comment: inspection.comment }} />
        </Card>
      )}

      {step === "checks" && (
        <ChecksEditor inspectionId={id} initialItems={inspection.items.map((i) => ({ id: i.id, category: i.category, name: i.name, status: i.status }))} />
      )}

      {step === "defects" && (
        <div className="mx-auto max-w-3xl">
          <DefectsEditor
            inspectionId={id}
            defects={inspection.defects.map((d) => ({
              id: d.id, category: d.category, title: d.title, description: d.description, severity: d.severity,
              recommendation: d.recommendation?.text ?? "", cost: d.recommendation?.estimatedCost ?? null,
              photos: d.attachments.map((a) => ({ id: a.id, url: `/api/files/${a.id}` })),
            }))}
            suggestions={inspection.items
              .filter((i) => (i.status === "REPAIR" || i.status === "ATTENTION") && !inspection.defects.some((d) => d.category === i.category && d.title === i.name))
              .map((i) => ({ itemId: i.id, category: i.category, name: i.name, repair: i.status === "REPAIR" }))}
          />
          <div className="mt-4 flex justify-between gap-3">
            <LinkButton href={`/inspections/${id}/edit?step=checks`} size="lg">К осмотру</LinkButton>
            <LinkButton href={`/inspections/${id}/edit?step=preview`} variant="primary" size="lg">Предпросмотр<ChevronRight className="size-4" aria-hidden /></LinkButton>
          </div>
        </div>
      )}

      {step === "preview" && organization && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="order-2 lg:order-1">
            <p className="mb-2 text-[13px] text-muted">Так отчёт увидит клиент на телефоне.</p>
            <div className="mx-auto max-w-[420px] overflow-hidden rounded-[32px] border-[6px] border-ink/90 bg-canvas shadow-float">
              <div className="max-h-[70dvh] overflow-y-auto" tabIndex={0} role="region" aria-label="Предпросмотр клиентского отчёта">
                <ReportView
                  report={buildReport(inspection, organization, {
                    photo: (photoId) => `/api/files/${photoId}`,
                    logo: organization.logoId ? `/api/files/${organization.logoId}` : null,
                  })}
                />
              </div>
            </div>
          </div>
          <Card className="order-1 p-4 sm:p-5 lg:sticky lg:top-20 lg:order-2">
            <h2 className="font-semibold">Перед публикацией</h2>
            {reviewNotes(inspection).length ? (
              <ul className="mt-2 space-y-2 text-[13px]">
                {reviewNotes(inspection).map((note) => (
                  <li key={note} className="flex gap-2"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn-dot" aria-hidden />{note}</li>
                ))}
              </ul>
            ) : <p className="mt-2 text-[13px] text-muted">Замечаний нет.</p>}
            <p className="mt-3 flex gap-2 text-[13px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />После публикации появится ссылка. Изменить отчёт можно, пока клиент не принял решение.</p>
            <div className="mt-4 grid gap-2">
              <PublishButton action={publish.bind(null, id)} />
              <LinkButton href={`/inspections/${id}/edit?step=defects`}>Вернуться к неисправностям</LinkButton>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
