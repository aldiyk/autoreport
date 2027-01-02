import type { Decision } from "@/generated/prisma/enums";

export type ServiceStatus = { label: string; tone: "neutral" | "accent" | "ok" | "warn" };

/**
 * Статус обслуживания для карточки автомобиля. Считается только по тому, что уже есть в базе:
 * невыполненные рекомендации опубликованных отчётов и дата последнего визита.
 */
export function serviceStatus(open: { decision: Decision | null }[], lastVisitAt: Date | null): ServiceStatus {
  if (open.some((r) => r.decision === null)) return { label: "Ждёт решения клиента", tone: "warn" };
  if (open.some((r) => r.decision === "APPROVED")) return { label: "Согласованы работы", tone: "accent" };
  if (open.length) return { label: "Есть невыполненные рекомендации", tone: "neutral" };
  if (lastVisitAt) return { label: "Открытых работ нет", tone: "ok" };
  return { label: "Визитов ещё не было", tone: "neutral" };
}
