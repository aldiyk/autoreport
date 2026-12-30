"use client";
import { LoaderCircle } from "lucide-react";
import { useRef, useTransition, type ReactNode } from "react";
import type { FormState } from "@/server/action";
import { buttonClass } from "./ui/styles";
import { useToast } from "./ui/toast";

/** Действие, которое нельзя отменить случайным нажатием. */
export function ConfirmButton({
  action, title, text, confirmLabel, children, variant = "secondary", size = "md", className,
}: {
  action: () => Promise<FormState>;
  title: string;
  text: string;
  confirmLabel: string;
  children: ReactNode;
  variant?: "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  return (
    <>
      <button type="button" className={buttonClass(variant, size, className)} onClick={() => dialog.current?.showModal()}>{children}</button>
      <dialog ref={dialog} className="animate-rise m-auto w-[min(400px,calc(100vw-32px))] rounded-xl border border-line bg-surface p-5 text-ink">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        <p className="mt-1.5 text-muted">{text}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={buttonClass("secondary")} onClick={() => dialog.current?.close()}>Отмена</button>
          <button
            type="button"
            disabled={pending}
            className={buttonClass(variant === "danger" ? "danger" : "primary")}
            onClick={() =>
              startTransition(async () => {
                const result = await action();
                if (result?.error) toast(result.error, "error");
                else if (result?.success) toast(result.success);
                dialog.current?.close();
              })
            }
          >
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
