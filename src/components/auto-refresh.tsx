"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Без перезагрузки: мастер видит решения клиента, клиент — выполненные работы. */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(refresh, seconds * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router, seconds]);
  return null;
}
