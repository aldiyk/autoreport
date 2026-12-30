import { AlertTriangle, Check, CheckCheck, Clock3, Minus, PauseCircle, Wrench, X } from "lucide-react";
import type { Decision, InspectionStatus, ItemStatus, Severity } from "@/generated/prisma/enums";
import { DECISION_LABELS, ITEM_STATUS_LABELS, SEVERITY_LABELS } from "@/lib/labels";
import { Badge, type Tone } from "./ui";

const item: Record<ItemStatus, [Tone, typeof Check]> = {
  OK: ["ok", Check],
  ATTENTION: ["warn", AlertTriangle],
  REPAIR: ["bad", Wrench],
  NOT_CHECKED: ["neutral", Minus],
};
export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const [tone, icon] = item[status];
  return <Badge tone={tone} icon={icon}>{ITEM_STATUS_LABELS[status]}</Badge>;
}

const severity: Record<Severity, Tone> = { LOW: "neutral", MEDIUM: "warn", HIGH: "bad", CRITICAL: "bad" };
export function SeverityBadge({ severity: s }: { severity: Severity }) {
  return <Badge tone={severity[s]} icon={s === "CRITICAL" ? AlertTriangle : undefined}>{SEVERITY_LABELS[s]} важность</Badge>;
}

const decisions: Record<Decision | "PENDING", [Tone, typeof Check]> = {
  PENDING: ["neutral", Clock3],
  APPROVED: ["accent", Check],
  DECLINED: ["bad", X],
  POSTPONED: ["warn", PauseCircle],
};
/** Решение клиента. Выполнение работы показывается отдельным значком. */
export function DecisionBadge({ decision }: { decision: Decision | null }) {
  const [tone, icon] = decisions[decision ?? "PENDING"];
  return <Badge tone={tone} icon={icon}>{DECISION_LABELS[decision ?? "PENDING"]}</Badge>;
}

export const DoneBadge = () => <Badge tone="ok" icon={CheckCheck}>Выполнено</Badge>;
export const FixedBadge = () => <Badge tone="ok" icon={CheckCheck}>Устранено</Badge>;

export function InspectionBadge({ status, recommendations }: { status: InspectionStatus; recommendations: { decision: Decision | null; workItem: object | null }[] }) {
  if (status === "DRAFT") return <Badge>Черновик</Badge>;
  const open = recommendations.filter((r) => !r.workItem);
  const pending = open.filter((r) => r.decision === null).length;
  if (pending) return <Badge tone="warn" icon={Clock3}>Ждёт решения: {pending}</Badge>;
  if (recommendations.length && !open.length) return <Badge tone="ok" icon={CheckCheck}>Работы выполнены</Badge>;
  if (recommendations.length) return <Badge tone="accent" icon={Check}>Решения получены</Badge>;
  return <Badge tone="ok" icon={Check}>Опубликован</Badge>;
}
