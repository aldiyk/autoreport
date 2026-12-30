"use client";
import { LoaderCircle, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/styles";
import type { FormState } from "@/server/action";

export function PublishButton({ action }: { action: () => Promise<FormState> }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button type="button" disabled={pending} className={buttonClass("primary", "lg")}
        onClick={() => startTransition(async () => { setError(null); const result = await action(); if (result?.error) setError(result.error); })}>
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
        Опубликовать отчёт
      </button>
      {error && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-[13px] text-bad">{error}</p>}
    </>
  );
}
