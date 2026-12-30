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

type StateDefect = {
  category: SystemCategory;
  severity: Severity;
  recommendation: { workItem: { restoredSystem: boolean } | null } | null;
};

export const isResolved = (d: StateDefect) => !!d.recommendation?.workItem?.restoredSystem;
const isProblem = (s: ItemStatus) => s === "ATTENTION" || s === "REPAIR";

/**
 * Состояние на сегодня: отмеченное при осмотре минус устранённое. Система становится
 * исправной, когда по всем её неисправностям работы выполнены и мастер подтвердил,
 * что после них всё в порядке. Записи самого осмотра не меняются.
 */
export function currentState<I extends { category: SystemCategory; status: ItemStatus }>(items: I[], defects: StateDefect[]) {
  const restored = new Set(
    defects.map((d) => d.category).filter((c) => defects.every((d) => d.category !== c || isResolved(d))),
  );
  const now = items.map((item) => {
    const fixed = restored.has(item.category) && isProblem(item.status);
    return { ...item, status: fixed ? ("OK" as ItemStatus) : item.status, fixed };
  });
  const open = defects.filter((d) => !isResolved(d));
  const allFixed = defects.length > 0 && open.length === 0 && !now.some((i) => isProblem(i.status));
  return {
    items: now,
    systems: summarizeSystems(now).map((s) => ({ ...s, fixed: now.some((i) => i.category === s.category && i.fixed) })),
    verdict: allFixed ? { level: "ok" as VerdictLevel, title: "Неисправности устранены" } : verdict(now, open),
    /** Итог при осмотре — показываем, если после него что-то устранили. */
    found: open.length < defects.length ? verdict(items, defects).title : null,
  };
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
  /** Итог при осмотре, если с тех пор неисправности устраняли. */
  foundVerdict: string | null;
  systems: (SystemSummary & { fixed: boolean; fixedAt: Date | null; items: { name: string; status: ItemStatus; fixed: boolean }[] })[];
  defects: {
    id: string;
    category: SystemCategory;
    title: string;
    description: string | null;
    severity: Severity;
    fixed: boolean;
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
