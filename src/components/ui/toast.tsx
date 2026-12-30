"use client";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { cn } from "./styles";

type Toast = { id: number; text: string; error: boolean };
const ToastContext = createContext<(text: string, kind?: "success" | "error") => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const push = useCallback((text: string, kind: "success" | "error" = "success") => {
    const id = ++nextId.current;
    setToasts((list) => [...list.slice(-2), { id, text, error: kind === "error" }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:right-6 md:bottom-6 md:left-auto md:items-end md:px-0">
        {toasts.map((t) => (
          <div key={t.id} role={t.error ? "alert" : "status"}
            className={cn("animate-rise flex max-w-sm items-start gap-2 rounded-lg border bg-surface px-3.5 py-2.5 shadow-lg shadow-ink/10", t.error ? "border-bad-dot" : "border-line")}>
            {t.error ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
