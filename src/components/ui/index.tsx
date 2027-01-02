import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { buttonClass, cn } from "./styles";

export { buttonClass, cn };

export function LinkButton({
  variant, size, className, ...props
}: ComponentProps<typeof Link> & { variant?: Parameters<typeof buttonClass>[0]; size?: Parameters<typeof buttonClass>[1] }) {
  return <Link {...props} className={buttonClass(variant, size, className)} />;
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section {...props} className={cn("panel", className)} />;
}

export function CardTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-2.5 sm:px-5", className)}>
      <h2 className="text-[14px] font-semibold tracking-[-0.005em]">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({
  title, description, back, actions, meta,
}: { title: ReactNode; description?: ReactNode; back?: { href: string; label: string }; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <header className="mb-5 sm:mb-6">
      {back && (
        <Link href={back.href} className="mb-2 -ml-1 inline-flex items-center gap-0.5 rounded-sm text-[13px] text-muted hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-1 text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="chrome grid size-12 place-items-center rounded-full border border-line-strong/70 shadow-card">
        <Icon className="size-5.5 text-muted" strokeWidth={1.6} aria-hidden />
      </span>
      <p className="mt-3 font-medium">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[13px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const tones = {
  neutral: "bg-sunken text-muted",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] leading-4 font-medium whitespace-nowrap ring-1 ring-current/12 ring-inset", tones[tone])}>
      {Icon && <Icon className="size-3" strokeWidth={2.25} aria-hidden />}
      {children}
    </span>
  );
}

export function Pagination({ page, pages, total, params, path }: { page: number; pages: number; total: number; params: Record<string, string | undefined>; path: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const query = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => !!e[1]));
    return `${path}?${query}`;
  };
  return (
    <nav aria-label="Страницы" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-muted">
      <span className="num">Страница {page} из {pages}, всего {total}</span>
      <span className="flex gap-2">
        {page > 1 && <LinkButton href={href(page - 1)} size="sm"><ChevronLeft className="size-4" aria-hidden />Назад</LinkButton>}
        {page < pages && <LinkButton href={href(page + 1)} size="sm">Дальше<ChevronRight className="size-4" aria-hidden /></LinkButton>}
      </span>
    </nav>
  );
}

/** Подпись и значение в карточках. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  );
}

/** Инициалы в «хромированном» круге — для клиентов и профиля. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("");
  return (
    <span aria-hidden className={cn("chrome grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-[12px] font-semibold text-muted", className)}>
      {initials}
    </span>
  );
}
