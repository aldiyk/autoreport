import type { Metadata } from "next";
import { CustomerForm } from "@/components/customer-form";
import { PageHeader } from "@/components/ui";
import { requireSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Новый клиент" };

export default async function NewCustomerPage() {
  await requireSession();
  return (
    <>
      <PageHeader title="Новый клиент" back={{ href: "/customers", label: "Клиенты" }} />
      <CustomerForm />
    </>
  );
}
