import { saveCustomer } from "@/app/(cabinet)/customers/actions";
import { formatPhone } from "@/lib/format";
import { Card, LinkButton } from "./ui";
import { ActionForm, SubmitButton, TextareaField, TextField } from "./ui/form";

export function CustomerForm({ customer }: { customer?: { id: string; name: string; phone: string; email: string | null; note: string | null } }) {
  return (
    <Card className="max-w-xl p-4 sm:p-6">
      <ActionForm action={saveCustomer.bind(null, customer?.id ?? null)} className="grid gap-4 sm:grid-cols-2">
        <TextField className="sm:col-span-2" name="name" label="Имя" autoComplete="off" defaultValue={customer?.name} />
        <TextField name="phone" label="Телефон" type="tel" inputMode="tel" placeholder="+7 701 123-45-67" defaultValue={customer ? formatPhone(customer.phone) : ""} />
        <TextField name="email" label="Почта" type="email" optional defaultValue={customer?.email ?? ""} />
        <TextareaField className="sm:col-span-2" name="note" label="Заметка" optional hint="Видна только сотрудникам" defaultValue={customer?.note ?? ""} />
        <div className="col-span-full flex justify-end gap-2 pt-1">
          <LinkButton href={customer ? `/customers/${customer.id}` : "/customers"}>Отмена</LinkButton>
          <SubmitButton>{customer ? "Сохранить" : "Добавить клиента"}</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}
