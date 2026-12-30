import { Car, MessageCircle, Pencil, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plate } from "@/components/plate";
import { Card, CardTitle, Detail, EmptyState, LinkButton, PageHeader, buttonClass } from "@/components/ui";
import { formatDate, formatMileage, formatPhone } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { getCustomer } from "@/server/services/customers";

export const metadata: Metadata = { title: "Карточка клиента" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const customer = await found(getCustomer(session, (await params).id));
  return (
    <>
      <PageHeader
        title={customer.name}
        back={{ href: "/customers", label: "Клиенты" }}
        actions={<LinkButton href={`/customers/${customer.id}/edit`}><Pencil className="size-4" aria-hidden />Изменить</LinkButton>}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card>
          <CardTitle>Контакты</CardTitle>
          <dl className="divide-y divide-line px-4 sm:px-5">
            <Detail label="Телефон"><span className="num">{formatPhone(customer.phone)}</span></Detail>
            {customer.email && <Detail label="Почта">{customer.email}</Detail>}
            {customer.note && <Detail label="Заметка">{customer.note}</Detail>}
            <Detail label="Клиент с">{formatDate(customer.createdAt)}</Detail>
          </dl>
          <div className="flex gap-2 border-t border-line p-4 sm:px-5">
            <a href={`tel:${customer.phone}`} className={buttonClass("secondary", "md", "flex-1")}><Phone className="size-4" aria-hidden />Позвонить</a>
            <a href={`https://wa.me/${customer.phone.slice(1)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md", "flex-1")}>
              <MessageCircle className="size-4 text-ok-dot" aria-hidden />WhatsApp
            </a>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardTitle action={<LinkButton href={`/vehicles/new?customer=${customer.id}`} size="sm"><Plus className="size-4" aria-hidden />Добавить автомобиль</LinkButton>}>
            Автомобили
          </CardTitle>
          {customer.vehicles.length ? (
            <ul className="divide-y divide-line">
              {customer.vehicles.map((v) => (
                <li key={v.id}>
                  <Link href={`/vehicles/${v.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-canvas sm:px-5">
                    <Plate plate={v.plate} />
                    <span className="font-medium">{v.make} {v.model} <span className="font-normal text-faint">{v.year}</span></span>
                    <span className="num ml-auto text-[13px] text-muted">{formatMileage(v.mileage)}{v.lastVisitAt && `, визит ${formatDate(v.lastVisitAt)}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Car} title="Автомобилей пока нет" />}
        </Card>
      </div>
    </>
  );
}
