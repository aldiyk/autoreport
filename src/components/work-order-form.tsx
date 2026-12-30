"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { completeWork } from "@/app/(cabinet)/vehicles/actions";
import type { Decision } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { DecisionBadge } from "./status";
import { ActionForm, CheckboxField, SubmitButton, TextareaField, TextField } from "./ui/form";
import { buttonClass, cn } from "./ui/styles";

export type OpenRecommendation = {
  id: string; title: string; text: string; cost: number | null; decision: Decision | null; report: string;
  system: string; flagged: string[];
};

export function WorkOrderForm({
  vehicleId, today, mileage, recommendations, preselected,
}: {
  vehicleId: string;
  today: string;
  mileage: number;
  recommendations: OpenRecommendation[];
  preselected: string[];
}) {
  const [selected, setSelected] = useState(() => new Set(preselected));
  const [extra, setExtra] = useState<number[]>(recommendations.length ? [] : [0]);
  const [nextExtra, setNextExtra] = useState(1);
  const unapproved = recommendations.some((r) => selected.has(r.id) && r.decision !== "APPROVED");

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <ActionForm action={completeWork.bind(null, vehicleId)} className="grid gap-4">
      {recommendations.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <h2 className="border-b border-line px-4 py-3 font-semibold sm:px-5">Из рекомендаций</h2>
          <ul className="divide-y divide-line">
            {recommendations.map((r) => {
              const on = selected.has(r.id);
              return (
                <li key={r.id} className={cn("px-4 py-3 sm:px-5", on && "bg-accent-soft/50")}>
                  <label className="flex cursor-pointer gap-3">
                    <input type="checkbox" checked={on} onChange={() => toggle(r.id)} className="mt-0.5 size-4.5 shrink-0 accent-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-start justify-between gap-x-3">
                        <span className="font-medium">{r.title}</span>
                        {r.cost !== null && <span className="num text-muted">{formatMoney(r.cost)}</span>}
                      </span>
                      <span className="block text-muted">{r.text}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-faint"><DecisionBadge decision={r.decision} />{r.report}</span>
                    </span>
                  </label>
                  {on && (
                    <div className="mt-3 grid gap-3 pl-7.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_180px]">
                      <input type="hidden" name="row" value={r.id} />
                      <input type="hidden" name={`rec:${r.id}`} value={r.id} />
                      <TextField name={`title:${r.id}`} label="Выполненная работа" defaultValue={r.text.slice(0, 160)} />
                      <TextField name={`parts:${r.id}`} label="Установленные детали" optional />
                      <TextField name={`cost:${r.id}`} label="Сумма, ₸" optional inputMode="numeric" defaultValue={r.cost ?? ""} />
                      <div className="col-span-full">
                        <CheckboxField name={`ok:${r.id}`} defaultChecked label={`После работы всё исправно: ${r.system}`}
                          hint={`${r.flagged.length ? `При осмотре отмечено: ${r.flagged.join(", ")}. ` : ""}Снимите отметку, если что-то ещё требует внимания.`} />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 font-semibold sm:px-5">Другие работы</h2>
        <div className="grid gap-4 px-4 py-4 sm:px-5">
          {extra.map((key) => (
            <div key={key} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_180px_36px] sm:items-end">
              <input type="hidden" name="row" value={`x${key}`} />
              <TextField name={`title:x${key}`} label="Выполненная работа" placeholder="Замена масла" />
              <TextField name={`parts:x${key}`} label="Установленные детали" optional />
              <TextField name={`cost:x${key}`} label="Сумма, ₸" optional inputMode="numeric" />
              <button type="button" onClick={() => setExtra((list) => list.filter((k) => k !== key))} className={buttonClass("ghost", "md", "!px-2.5 justify-self-start")}>
                <Trash2 className="size-4" aria-hidden /><span className="sm:sr-only">Убрать</span>
              </button>
            </div>
          ))}
          <button type="button" onClick={() => { setExtra((l) => [...l, nextExtra]); setNextExtra((n) => n + 1); }} className={buttonClass("secondary", "md", "justify-self-start")}>
            <Plus className="size-4" aria-hidden />Добавить работу
          </button>
        </div>
      </section>

      <section className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5">
        <TextField name="performedAt" label="Дата выполнения" type="date" max={today} defaultValue={today} />
        <TextField name="mileage" label="Итоговый пробег, км" inputMode="numeric" defaultValue={mileage} />
        <TextareaField className="col-span-full" name="comment" label="Комментарий" optional />
        {unapproved && (
          <div className="col-span-full rounded-md bg-warn-soft px-3 py-2">
            <CheckboxField name="confirmUnapproved" label="Клиент согласовал эти работы лично или по телефону"
              hint="Среди отмеченного есть работы без согласия в отчёте. Решение клиента в отчёте не изменится." />
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <SubmitButton size="lg">Записать в историю</SubmitButton>
      </div>
    </ActionForm>
  );
}
