import { useId } from "react";

/** Знак AutoReport: хромированная оправа, графитовое поле и строки отчёта. */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  // Свой id у каждого знака: градиент из скрытой копии в некоторых браузерах не виден
  const id = `logo${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#dfe3e9" />
          <stop offset=".75" stopColor="#b7c0cc" />
          <stop offset="1" stopColor="#e2e6eb" />
        </linearGradient>
      </defs>
      <rect x=".5" y=".5" width="31" height="31" rx="9.5" fill={`url(#${id})`} stroke="#aab3c0" />
      <rect x="4" y="4" width="24" height="24" rx="7" fill="#18212f" />
      <rect x="9" y="10" width="14" height="2.6" rx="1.3" fill="#fff" />
      <rect x="9" y="14.7" width="14" height="2.6" rx="1.3" fill="#c7cdd5" />
      <rect x="9" y="19.4" width="8.5" height="2.6" rx="1.3" fill="#6689b8" />
    </svg>
  );
}
