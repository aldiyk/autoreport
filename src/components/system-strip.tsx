import type { ItemStatus, SystemCategory } from "@/generated/prisma/enums";
import { CATEGORY_LABELS, ITEM_STATUS_LABELS } from "@/lib/labels";
import { cn } from "./ui/styles";

export const STATUS_DOT: Record<ItemStatus, string> = {
  OK: "bg-ok-dot",
  ATTENTION: "bg-warn-dot",
  REPAIR: "bg-bad-dot",
  NOT_CHECKED: "bg-idle-dot",
};

/** Девять систем автомобиля одной полоской: где проблема, видно без чтения. */
export function SystemStrip({ systems, className }: { systems: { category: SystemCategory; status: ItemStatus }[]; className?: string }) {
  const label = systems.map((s) => `${CATEGORY_LABELS[s.category]}: ${ITEM_STATUS_LABELS[s.status].toLowerCase()}`).join("; ");
  return (
    <span role="img" aria-label={label} className={cn("flex h-1.5 w-full gap-[2px]", className)}>
      {systems.map((s) => (
        <span key={s.category} title={`${CATEGORY_LABELS[s.category]}: ${ITEM_STATUS_LABELS[s.status].toLowerCase()}`} className={cn("flex-1 rounded-[1px]", STATUS_DOT[s.status])} />
      ))}
    </span>
  );
}
