import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "../ui/styles";

export const STEPS = [
  { key: "vehicle", label: "Автомобиль" },
  { key: "info", label: "Основное" },
  { key: "checks", label: "Осмотр" },
  { key: "defects", label: "Неисправности" },
  { key: "preview", label: "Предпросмотр" },
  { key: "publish", label: "Публикация" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];

/** Шаги 2–5 кликабельны, когда черновик уже создан. */
export function Stepper({ current, inspectionId }: { current: StepKey; inspectionId?: string }) {
  const index = STEPS.findIndex((s) => s.key === current);
  return (
    <nav aria-label="Этапы диагностики" className="mb-5">
      <div className="md:hidden">
        <div className="flex justify-between text-[13px]">
          <span className="font-medium">{STEPS[index]!.label}</span>
          <span className="num text-faint">Шаг {index + 1} из {STEPS.length}</span>
        </div>
        <div className="mt-1.5 flex gap-1">
          {STEPS.map((s, i) => <span key={s.key} className={cn("h-1 flex-1 rounded-full", i <= index ? "bg-accent" : "bg-line-strong/60")} />)}
        </div>
      </div>
      <ol className="hidden items-center gap-2 md:flex">
        {STEPS.map((step, i) => {
          const clickable = inspectionId && i >= 1 && i <= 4 && i !== index;
          const content = (
            <>
              <span className={cn("num grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
                i < index ? "border-accent bg-accent text-white" : i === index ? "border-accent bg-surface text-accent ring-4 ring-brand/20" : "border-line-strong bg-surface text-faint")}>
                {i < index ? <Check className="size-3" strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span className={cn("text-[13px] whitespace-nowrap", i === index ? "font-semibold" : "sr-only text-muted xl:not-sr-only")}>{step.label}</span>
            </>
          );
          return (
            <li key={step.key} aria-current={i === index ? "step" : undefined} className="flex flex-1 items-center gap-2 last:flex-none">
              {clickable ? <Link href={`/inspections/${inspectionId}/edit?step=${step.key}`} className="flex items-center gap-1.5 rounded-sm hover:underline">{content}</Link> : <span className="flex items-center gap-1.5">{content}</span>}
              {i < STEPS.length - 1 && <span aria-hidden className="h-px min-w-3 flex-1 bg-line-strong" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
