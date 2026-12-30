import type { Metadata } from "next";
import { Plate } from "@/components/plate";
import { PageHeader } from "@/components/ui";
import { WorkOrderForm } from "@/components/work-order-form";
import { formatDate, todayISO } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { found } from "@/server/found";
import { getVehicle } from "@/server/services/vehicles";
import { openRecommendations } from "@/server/services/workorders";

export const metadata: Metadata = { title: "Выполненные работы" };

export default async function CompleteWorkPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const vehicle = await found(getVehicle(session, (await params).id));
  const recommendations = await openRecommendations(session, vehicle.id);
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Выполненные работы"
        meta={<Plate plate={vehicle.plate} size="md" />}
        description={`${vehicle.make} ${vehicle.model}. Отметьте то, что действительно сделано.`}
        back={{ href: `/vehicles/${vehicle.id}`, label: `${vehicle.make} ${vehicle.model}` }}
      />
      <WorkOrderForm
        vehicleId={vehicle.id}
        today={todayISO()}
        mileage={vehicle.mileage}
        recommendations={recommendations.map((r) => ({
          id: r.id, title: r.defect.title, text: r.text, cost: r.estimatedCost, decision: r.decision,
          report: `Отчёт №${r.inspection.number} от ${formatDate(r.inspection.date)}`,
        }))}
        preselected={recommendations.filter((r) => r.decision === "APPROVED").map((r) => r.id)}
      />
    </div>
  );
}
