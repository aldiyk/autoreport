import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { customerOptions } from "@/server/services/customers";
import { getVehicle } from "@/server/services/vehicles";

export const metadata: Metadata = { title: "Редактирование автомобиля" };

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const v = await found(getVehicle(session, (await params).id));
  return (
    <>
      <PageHeader title="Редактирование автомобиля" back={{ href: `/vehicles/${v.id}`, label: `${v.make} ${v.model}` }} />
      <Card className="max-w-2xl p-4 sm:p-6">
        <VehicleForm
          vehicle={{ id: v.id, make: v.make, model: v.model, year: v.year, plate: v.plate, vin: v.vin, mileage: v.mileage, customerId: v.customerId }}
          customers={await customerOptions(session)}
          submitLabel="Сохранить"
        />
      </Card>
    </>
  );
}
