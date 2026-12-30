import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { requireSession } from "@/server/auth/session";
import { customerOptions } from "@/server/services/customers";

export const metadata: Metadata = { title: "Новый автомобиль" };

export default async function NewVehiclePage({ searchParams }: { searchParams: Promise<{ customer?: string; next?: string }> }) {
  const session = await requireSession();
  const { customer, next } = await searchParams;
  const forInspection = next === "inspection";
  return (
    <>
      <PageHeader title="Новый автомобиль" back={forInspection ? { href: "/inspections/new", label: "Выбор автомобиля" } : { href: "/vehicles", label: "Автомобили" }} />
      <Card className="max-w-2xl p-4 sm:p-6">
        <VehicleForm customers={await customerOptions(session)} defaultCustomerId={customer} next={forInspection ? "inspection" : undefined}
          submitLabel={forInspection ? "Добавить и продолжить" : "Добавить автомобиль"} />
      </Card>
    </>
  );
}
