"use client";
import { Check, CheckCheck, Clock3, LoaderCircle, X } from "lucide-react";
import { useState, useTransition } from "react";
import { decide } from "@/app/r/[token]/actions";
import type { Decision } from "@/generated/prisma/enums";
import { cn } from "../ui/styles";

const OPTIONS: { value: Decision; label: string; done: string; icon: typeof Check; on: string; span: string }[] = [
  { value: "APPROVED", label: "Согласен на ремонт", done: "Вы согласились на ремонт", icon: Check, on: "bg-ok text-white ring-ok", span: "col-span-2" },
  { value: "POSTPONED", label: "Отложить", done: "Вы отложили ремонт", icon: Clock3, on: "bg-warn-soft text-warn ring-warn-dot", span: "" },
  { value: "DECLINED", label: "Отказываюсь", done: "Вы отказались от ремонта", icon: X, on: "bg-bad-soft text-bad ring-bad-dot", span: "" },
];

export function DecisionButtons({
  token, recommendationId, decision, decidedAt, performedAt,
}: {
  token?: string;
  recommendationId: string;
  decision: Decision | null;
  decidedAt: string | null;
  performedAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosen = OPTIONS.find((o) => o.value === decision);

  if (performedAt)
    return (
      <div className="rounded-lg bg-ok-soft px-3.5 py-3 text-ok">
        <p className="flex items-center gap-2 font-semibold"><CheckCheck className="size-4.5" aria-hidden />Работа выполнена {performedAt}</p>
        {chosen && decidedAt && <p className="mt-0.5 text-[13px]">{chosen.done} {decidedAt}</p>}
      </div>
    );

  return (
    <div>
      <div role="group" aria-label="Ваше решение" className="grid grid-cols-2 gap-2">
        {OPTIONS.map(({ value, label, icon: Icon, on, span }) => {
          const selected = decision === value;
          return (
            <button key={value} type="button" aria-pressed={selected} disabled={!token || pending}
              onClick={() => {
                if (!token || selected) return;
                setChoice(value);
                setError(null);
                startTransition(async () => {
                  try {
                    const result = await decide(token, recommendationId, value);
                    if (result.error) setError(result.error);
                  } catch {
                    setError("Нет связи. Проверьте интернет и нажмите ещё раз.");
                  }
                });
              }}
              className={cn("flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold ring-1 ring-inset transition-[background-color,box-shadow,transform] active:translate-y-px disabled:cursor-default",
                span,
                selected ? on : value === "APPROVED" && !decision ? "bg-linear-to-b from-[#4d6f9f] to-accent text-white shadow-[0_10px_20px_-12px_rgb(69_102_150/0.9)] ring-accent hover:from-accent hover:to-accent-hover" : "bg-linear-to-b from-white to-[#f2f4f7] text-ink ring-line-strong hover:to-sunken",
                !token && "opacity-60")}>
              {pending && choice === value ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Icon className="size-4" strokeWidth={2.5} aria-hidden />}
              {label}
            </button>
          );
        })}
      </div>
      <p role="status" className="mt-2 text-center text-[13px] text-muted">
        {!token ? "Клиент сможет ответить после публикации"
          : chosen && decidedAt ? <><span className="font-medium text-ink">{chosen.done}</span> {decidedAt}. Решение можно изменить, пока работа не выполнена.</>
          : null}
      </p>
      {error && <p role="alert" className="mt-2 rounded-md bg-bad-soft px-3 py-2 text-center text-[13px] text-bad">{error}</p>}
    </div>
  );
}
