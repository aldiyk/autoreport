import type { Metadata } from "next";
import { CustomerForm } from "@/components/customer-form";
import { PageHeader } from "@/components/ui";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { getCustomer } from "@/server/services/customers";

export const metadata: Metadata = { title: "Редактирование клиента" };

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const customer = await found(getCustomer(session, (await params).id));
  return (
    <>
      <PageHeader title="Редактирование клиента" back={{ href: `/customers/${customer.id}`, label: customer.name }} />
      <CustomerForm customer={customer} />
    </>
  );
}
