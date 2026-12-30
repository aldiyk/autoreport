"use client";
import { LoaderCircle, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "./ui/styles";

function useQueryParam(name: string) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const set = (value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  };
  return { value: params.get(name) ?? "", set, pending };
}

export function SearchInput({ placeholder }: { placeholder: string }) {
  const { value, set, pending } = useQueryParam("q");
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <form role="search" className="relative min-w-0 flex-1 basis-60" onSubmit={(e) => { e.preventDefault(); clearTimeout(timer.current); set(text.trim()); }}>
      {pending ? <LoaderCircle className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-faint" aria-hidden />
        : <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden />}
      <input
        type="search"
        value={text}
        aria-label={placeholder}
        placeholder={placeholder}
        className="control !pl-9"
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => set(next.trim()), 300);
        }}
      />
    </form>
  );
}

export function FilterSelect({ name, label, options, allLabel, className }: { name: string; label: string; options: [value: string, label: string][]; allLabel?: string; className?: string }) {
  const { value, set } = useQueryParam(name);
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)} className={cn("control !w-auto max-w-full flex-1 sm:flex-none", className)}>
      {allLabel !== undefined && <option value="">{allLabel}</option>}
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
