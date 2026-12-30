"use client";
import { AlertTriangle, Check, CheckCheck, ChevronLeft, ChevronRight, LoaderCircle, Minus, Wrench } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { markRemainingOk, setItemStatus } from "@/app/(cabinet)/inspections/actions";
import type { ItemStatus, SystemCategory } from "@/generated/prisma/enums";
import { CATEGORY_LABELS } from "@/lib/labels";
import { summarizeSystems } from "@/lib/report";
import { STATUS_DOT } from "../system-strip";
import { buttonClass, cn } from "../ui/styles";
import { useToast } from "../ui/toast";

type Item = { id: string; category: SystemCategory; name: string; status: ItemStatus };

const OPTIONS: { value: ItemStatus; label: string; short: string; icon: typeof Check; on: string }[] = [
  { value: "OK", label: "Исправно", short: "Исправно", icon: Check, on: "bg-ok-soft text-ok ring-ok-dot" },
  { value: "ATTENTION", label: "Требует внимания", short: "Внимание", icon: AlertTriangle, on: "bg-warn-soft text-warn ring-warn-dot" },
  { value: "REPAIR", label: "Требуется ремонт", short: "Ремонт", icon: Wrench, on: "bg-bad-soft text-bad ring-bad-dot" },
  { value: "NOT_CHECKED", label: "Не проверено", short: "Не пров.", icon: Minus, on: "bg-sunken text-ink ring-line-strong" },
];

export function ChecksEditor({ inspectionId, initialItems }: { inspectionId: string; initialItems: Item[] }) {
  const [items, setItems] = useState(initialItems);
  const [active, setActive] = useState<SystemCategory>(initialItems[0]!.category);
  const [saving, startSaving] = useTransition();
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const chips = useRef<HTMLDivElement>(null);

  const systems = summarizeSystems(items);
  const index = systems.findIndex((s) => s.category === active);
  const current = items.filter((i) => i.category === active);
  const untouched = current.filter((i) => i.status === "NOT_CHECKED").length;
  const checked = items.filter((i) => i.status !== "NOT_CHECKED").length;

  useEffect(() => {
    chips.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [active]);

  /** Показываем выбор сразу; если сервер не сохранил — возвращаем как было и говорим об этом. */
  function save(changes: Map<string, ItemStatus>, request: () => Promise<{ error?: string }>) {
    const previous = new Map(items.filter((i) => changes.has(i.id)).map((i) => [i.id, i.status]));
    const apply = (values: Map<string, ItemStatus>) => setItems((list) => list.map((i) => (values.has(i.id) ? { ...i, status: values.get(i.id)! } : i)));
    apply(changes);
    setFailed(false);
    startSaving(async () => {
      try {
        const { error } = await request();
        if (error) throw new Error(error);
      } catch (error) {
        apply(previous);
        setFailed(true);
        toast(error instanceof Error && error.message ? `Не сохранено: ${error.message}` : "Не сохранено. Проверьте интернет.", "error");
      }
    });
  }

  const select = (category: SystemCategory) => {
    setActive(category);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <div ref={chips} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:sticky lg:top-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:rounded-xl lg:border lg:border-line lg:bg-surface lg:p-2">
        {systems.map((s) => (
          <button key={s.category} type="button" onClick={() => setActive(s.category)} aria-current={s.category === active}
            className={cn("flex h-10 shrink-0 items-center gap-2 rounded-md border px-3 text-left lg:h-9 lg:border-0 lg:px-2.5",
              s.category === active ? "border-accent bg-accent-soft font-medium text-accent" : "border-line bg-surface text-ink hover:bg-canvas")}>
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[s.status])} />
            <span className="flex-1 whitespace-nowrap">{CATEGORY_LABELS[s.category]}</span>
            <span className="num text-[12px] text-faint">{s.checked}/{s.total}</span>
          </button>
        ))}
      </div>

      <div className="min-w-0">
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 sm:px-5">
            <h2 className="text-[15px] font-semibold">{CATEGORY_LABELS[active]}</h2>
            <button type="button" disabled={!untouched}
              onClick={() => save(new Map(current.filter((i) => i.status === "NOT_CHECKED").map((i) => [i.id, "OK" as const])), () => markRemainingOk(inspectionId, active))}
              className={buttonClass("secondary", "sm")}>
              <CheckCheck className="size-4 text-ok" aria-hidden />
              {untouched === current.length ? "Всё исправно" : "Остальное исправно"}
            </button>
          </div>
          <ul className="divide-y divide-line">
            {current.map((item) => (
              <li key={item.id} className="gap-4 px-4 py-3 sm:px-5 xl:flex xl:items-center xl:justify-between">
                <div id={`item-${item.id}`} className="mb-2 min-w-0 font-medium xl:mb-0">{item.name}</div>
                <div role="radiogroup" aria-labelledby={`item-${item.id}`} className="grid shrink-0 grid-cols-4 gap-1 xl:w-[404px]">
                  {OPTIONS.map(({ value, label, short, icon: Icon, on }) => {
                    const selected = item.status === value;
                    return (
                      <button key={value} type="button" role="radio" aria-checked={selected} aria-label={label}
                        onClick={() => !selected && save(new Map([[item.id, value]]), () => setItemStatus(inspectionId, item.id, value))}
                        className={cn("flex h-12 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] ring-1 ring-inset sm:h-9 sm:flex-row sm:gap-1.5 sm:text-[12px]",
                          selected ? cn("font-semibold", on) : "text-muted ring-line hover:bg-canvas")}>
                        <Icon className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden />
                        {short}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-3 flex items-center justify-between gap-3">
          <button type="button" disabled={index === 0} onClick={() => select(systems[index - 1]!.category)} className={buttonClass("secondary", "lg")}>
            <ChevronLeft className="size-4" aria-hidden /><span className="sr-only sm:not-sr-only">Назад</span>
          </button>
          <p role="status" className={cn("num flex items-center gap-1.5 text-center text-[12px]", failed ? "text-bad" : "text-faint")}>
            {saving ? <><LoaderCircle className="size-3.5 animate-spin" aria-hidden />Сохраняем</> : failed ? "Последнее изменение не сохранено" : `Проверено ${checked} из ${items.length}`}
          </p>
          {index < systems.length - 1 ? (
            <button type="button" onClick={() => select(systems[index + 1]!.category)} className={buttonClass("primary", "lg")}>
              Дальше<ChevronRight className="size-4" aria-hidden />
            </button>
          ) : (
            <Link href={`/inspections/${inspectionId}/edit?step=defects`} className={buttonClass("primary", "lg")}>
              К неисправностям<ChevronRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        {index < systems.length - 1 && (
          <p className="mt-3 text-center">
            <Link href={`/inspections/${inspectionId}/edit?step=defects`} className="text-[13px] text-accent hover:underline">Перейти к неисправностям</Link>
          </p>
        )}
      </div>
    </div>
  );
}
