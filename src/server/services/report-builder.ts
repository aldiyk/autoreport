import type { Organization } from "@/generated/prisma/client";
import { SEVERITY_RANK } from "@/lib/labels";
import { currentState, isResolved, type ReportData } from "@/lib/report";
import type { FullInspection } from "./inspections";

/** Один сборщик для предпросмотра и клиентской страницы — клиент видит ровно то, что проверил мастер. */
export function buildReport(
  inspection: FullInspection,
  org: Organization,
  urls: { photo: (attachmentId: string) => string; logo: string | null },
): ReportData {
  const { vehicle } = inspection;
  const state = currentState(inspection.items, inspection.defects);
  // Дата последней работы по системе
  const fixedAt = (category: string) =>
    inspection.defects
      .filter((d) => d.category === category)
      .reduce<Date | null>((latest, d) => {
        const at = d.recommendation?.workItem?.workOrder.performedAt;
        return at && (!latest || at > latest) ? at : latest;
      }, null);
  return {
    shop: {
      name: org.name, logoUrl: urls.logo, address: org.address, phone: org.phone, whatsapp: org.whatsapp,
      email: org.email, website: org.website, workingHours: org.workingHours, note: org.reportNote,
    },
    vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year, plate: vehicle.plate, vin: org.showVin ? vehicle.vin : null },
    inspection: {
      date: inspection.date, mileage: inspection.mileage, comment: inspection.comment,
      masterName: org.showMasterName ? inspection.masterName : null,
    },
    verdict: state.verdict,
    foundVerdict: state.found,
    systems: state.systems.map((s) => ({
      ...s,
      fixedAt: s.fixed ? fixedAt(s.category) : null,
      items: state.items
        .filter((i) => i.category === s.category && (org.showCheckedItems || i.fixed || i.status === "ATTENTION" || i.status === "REPAIR"))
        .map((i) => ({ name: i.name, status: i.status, fixed: i.fixed })),
    })),
    defects: [...inspection.defects]
      .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
      .flatMap((d) => {
        const r = d.recommendation;
        if (!r) return [];
        return [{
          id: d.id, category: d.category, title: d.title, description: d.description, severity: d.severity, fixed: isResolved(d),
          photos: d.attachments.map((a) => ({ id: a.id, url: urls.photo(a.id), width: a.width, height: a.height })),
          recommendation: {
            id: r.id, text: r.text, cost: org.showPrices ? r.estimatedCost : null,
            decision: r.decision, decidedAt: r.decidedAt, performedAt: r.workItem?.workOrder.performedAt ?? null,
          },
        }];
      }),
    showPrices: org.showPrices,
  };
}
