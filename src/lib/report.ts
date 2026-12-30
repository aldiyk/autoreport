import type { Decision, ItemStatus, Severity, SystemCategory } from "@/generated/prisma/enums";
import { CATEGORY_ORDER } from "./checklist";
import { plural } from "./format";

export type SystemSummary = {
  category: SystemCategory;
  status: ItemStatus;
  checked: number;
  total: number;
};

/** Статус системы — худший из статусов её пунктов, выставленных мастером. */
export function summarizeSystems(items: { category: SystemCategory; status: ItemStatus }[]): SystemSummary[] {
  return CATEGORY_ORDER.map((category) => {
    const own = items.filter((i) => i.category === category);
    const has = (s: ItemStatus) => own.some((i) => i.status === s);
    const status: ItemStatus = has("REPAIR") ? "REPAIR" : has("ATTENTION") ? "ATTENTION" : has("OK") ? "OK" : "NOT_CHECKED";
    return { category, status, checked: own.filter((i) => i.status !== "NOT_CHECKED").length, total: own.length };
  });
}

export type VerdictLevel = "ok" | "attention" | "repair" | "unchecked";

/** Общий итог только сводит то, что отметил специалист, — ничего не диагностирует сам. */
export function verdict(
  items: { status: ItemStatus }[],
  defects: { severity: Severity }[],
): { level: VerdictLevel; title: string } {
  if (defects.some((d) => d.severity === "CRITICAL")) return { level: "repair", title: "Есть критические неисправности" };
  if (items.some((i) => i.status === "REPAIR") || defects.some((d) => d.severity === "HIGH"))
    return { level: "repair", title: "Требуется ремонт" };
  if (items.some((i) => i.status === "ATTENTION") || defects.length > 0)
    return { level: "attention", title: "Требует внимания" };
  if (items.some((i) => i.status !== "NOT_CHECKED")) return { level: "ok", title: "Неисправностей не найдено" };
  return { level: "unchecked", title: "Системы не проверялись" };
}

/** Строка под общим итогом: сколько систем в каком состоянии. */
export function systemsBreakdown(systems: { status: ItemStatus }[]): string {
  const count = (s: ItemStatus) => systems.filter((x) => x.status === s).length;
  const repair = count("REPAIR");
  const attention = count("ATTENTION");
  const ok = count("OK");
  const unchecked = count("NOT_CHECKED");
  const verb = (n: number) => plural(n, ["требует", "требуют", "требуют"]);
  const parts = [
    repair && `${repair} ${verb(repair)} ремонта`,
    attention && `${attention} ${verb(attention)} внимания`,
    ok && `${ok} в порядке`,
    unchecked && `без проверки: ${unchecked}`,
  ].filter(Boolean).join(", ");
  return `Из ${systems.length} ${plural(systems.length, ["системы", "систем", "систем"])}: ${parts}`;
}

/** Всё, что видит клиент. Скрытые настройками данные сюда не попадают. */
export type ReportData = {
  shop: {
    name: string;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    website: string | null;
    workingHours: string | null;
    note: string | null;
  };
  vehicle: { make: string; model: string; year: number; plate: string; vin: string | null };
  inspection: { date: Date; mileage: number; masterName: string | null; comment: string | null };
  verdict: { level: VerdictLevel; title: string };
  systems: (SystemSummary & { items: { name: string; status: ItemStatus }[] })[];
  defects: {
    id: string;
    category: SystemCategory;
    title: string;
    description: string | null;
    severity: Severity;
    photos: { id: string; url: string; width: number | null; height: number | null }[];
    recommendation: {
      id: string;
      text: string;
      cost: number | null;
      decision: Decision | null;
      decidedAt: Date | null;
      performedAt: Date | null;
    };
  }[];
  showPrices: boolean;
};
