import type { Metadata } from "next";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, Card, CardTitle, PageHeader } from "@/components/ui";
import { FileField } from "@/components/ui/file-field";
import { ActionForm, CheckboxField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { formatPhone } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/labels";
import { requireSession } from "@/server/auth/session";
import { getOrganization, listTeam } from "@/server/services/organization";
import { deleteLogo, saveSettings, uploadLogo } from "./actions";

export const metadata: Metadata = { title: "Настройки" };

export default async function SettingsPage() {
  const session = await requireSession();
  const [org, team] = await Promise.all([getOrganization(session), listTeam(session)]);
  const owner = session.role === "OWNER";
  const phone = (p: string | null) => (p ? formatPhone(p) : "");

  return (
    <div className="max-w-3xl">
      <PageHeader title="Настройки автосервиса" description={owner ? "Эти данные клиент видит в отчёте." : "Менять настройки может только владелец."} />
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardTitle>Логотип</CardTitle>
          <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-canvas">
              {org.logoId
                // eslint-disable-next-line @next/next/no-img-element -- файл отдаётся по сессии, оптимизатор Next его не получит
                ? <img src={`/api/files/${org.logoId}`} alt="Логотип автосервиса" className="max-h-full max-w-full object-contain" />
                : <span className="text-[12px] text-faint">нет</span>}
            </div>
            {owner && (
              <div className="min-w-0 flex-1">
                <ActionForm action={uploadLogo} className="flex flex-wrap items-center gap-2">
                  <FileField name="logo" label="Выбрать файл" accept="image/png,image/jpeg,image/webp" maxMb={3} />
                  <SubmitButton variant="secondary">Загрузить</SubmitButton>
                </ActionForm>
                <p className="mt-1.5 text-[12px] text-faint">PNG, JPG или WebP до 3 МБ.</p>
                {org.logoId && (
                  <ConfirmButton action={deleteLogo} title="Удалить логотип?" text="В отчётах останется только название." confirmLabel="Удалить" variant="ghost" size="sm" className="mt-2 -ml-2.5">
                    Удалить логотип
                  </ConfirmButton>
                )}
              </div>
            )}
          </div>
        </Card>

        <ActionForm action={saveSettings} className="grid grid-cols-1 gap-4">
          <fieldset disabled={!owner} className="contents">
            <Card>
              <CardTitle>Об автосервисе</CardTitle>
              <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                <TextField className="sm:col-span-2" name="name" label="Название" defaultValue={org.name} />
                <TextField className="sm:col-span-2" name="address" label="Адрес" optional defaultValue={org.address ?? ""} />
                <TextField name="phone" label="Телефон" type="tel" optional defaultValue={phone(org.phone)} />
                <TextField name="whatsapp" label="WhatsApp" type="tel" optional defaultValue={phone(org.whatsapp)} />
                <TextField name="email" label="Почта" type="email" optional defaultValue={org.email ?? ""} />
                <TextField name="website" label="Сайт или Instagram" optional defaultValue={org.website ?? ""} />
                <TextField className="sm:col-span-2" name="workingHours" label="График работы" optional placeholder="Пн–Сб 9:00–19:00" defaultValue={org.workingHours ?? ""} />
              </div>
            </Card>
            <Card>
              <CardTitle>Клиентский отчёт</CardTitle>
              <div className="grid gap-2 p-4 sm:p-5">
                <CheckboxField name="showPrices" label="Показывать стоимость работ" defaultChecked={org.showPrices} />
                <CheckboxField name="showMasterName" label="Показывать имя мастера" defaultChecked={org.showMasterName} />
                <CheckboxField name="showCheckedItems" label="Показывать все проверенные пункты" hint="Если выключить, останутся только пункты с замечаниями" defaultChecked={org.showCheckedItems} />
                <CheckboxField name="showVin" label="Показывать VIN" hint="Отчёт открывает любой, у кого есть ссылка" defaultChecked={org.showVin} />
                <TextareaField className="mt-2" name="reportNote" label="Примечание внизу отчёта" optional placeholder="Цены предварительные и могут измениться после разборки узла." defaultValue={org.reportNote ?? ""} />
              </div>
            </Card>
          </fieldset>
          {owner && <div className="flex justify-end"><SubmitButton size="lg">Сохранить настройки</SubmitButton></div>}
        </ActionForm>

        <Card>
          <CardTitle>Сотрудники</CardTitle>
          <ul className="divide-y divide-line">
            {team.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="font-medium">{m.user.name}</div>
                  <div className="truncate text-[13px] text-faint">{m.position ? `${m.position}, ` : ""}{m.user.email}</div>
                </div>
                <Badge tone={m.role === "OWNER" ? "accent" : "neutral"}>{ROLE_LABELS[m.role]}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
