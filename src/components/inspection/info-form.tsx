import type { ComponentProps } from "react";
import { ActionForm, SubmitButton, TextareaField, TextField } from "../ui/form";

export function InfoForm({
  action, defaults, today, submitLabel,
}: {
  action: ComponentProps<typeof ActionForm>["action"];
  defaults: { date: string; mileage: number; masterName: string; comment: string | null };
  today: string;
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      <TextField name="date" label="Дата диагностики" type="date" max={today} defaultValue={defaults.date} />
      <TextField name="mileage" label="Текущий пробег, км" inputMode="numeric" defaultValue={defaults.mileage} />
      <TextField className="col-span-full" name="masterName" label="Мастер" defaultValue={defaults.masterName} />
      <TextareaField className="col-span-full" name="comment" label="Общий комментарий" optional hint="Клиент увидит его в отчёте" defaultValue={defaults.comment ?? ""} />
      <div className="col-span-full flex justify-end pt-1">
        <SubmitButton size="lg">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
