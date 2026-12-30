"use client";
import { Car, ClipboardCheck, History, LayoutGrid, LogOut, Menu, Plus, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { LogoMark } from "./logo";
import { buttonClass, cn } from "./ui/styles";

const ITEMS = [
  { href: "/dashboard", label: "Главная", icon: LayoutGrid },
  { href: "/inspections", label: "Диагностики", icon: ClipboardCheck },
  { href: "/vehicles", label: "Автомобили", icon: Car },
  { href: "/customers", label: "Клиенты", icon: Users },
  { href: "/history", label: "История обслуживания", icon: History },
  { href: "/settings", label: "Настройки", icon: Settings },
];

type Props = { shop: string; user: string; role: string; logout: () => Promise<void> };

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ shop, user, role, logout }: Props) {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[68px] shrink-0 flex-col border-r border-line bg-surface md:flex lg:w-[236px]">
      <div className="flex h-16 items-center gap-2.5 px-5 lg:px-4">
        <LogoMark />
        <div className="hidden min-w-0 lg:block">
          <div className="text-[14px] leading-tight font-semibold">AutoReport</div>
          <div className="truncate text-[12px] text-faint">{shop}</div>
        </div>
      </div>
      <div className="px-3">
        <Link href="/inspections/new" title="Новая диагностика" className={buttonClass("primary", "md", "w-full !px-0 lg:!px-3")}>
          <Plus className="size-4" aria-hidden />
          <span className="sr-only lg:not-sr-only">Новая диагностика</span>
        </Link>
      </div>
      <nav aria-label="Разделы" className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} title={label} aria-current={active(href) ? "page" : undefined}
            className={cn("flex h-9 items-center justify-center gap-2.5 rounded-md lg:justify-start lg:px-2.5",
              active(href) ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-sunken hover:text-ink")}>
            <Icon className="size-[17px] shrink-0" strokeWidth={1.8} aria-hidden />
            <span className="sr-only truncate lg:not-sr-only">{label}</span>
          </Link>
        ))}
      </nav>
      <div className="flex items-center justify-center gap-2 border-t border-line p-3 lg:justify-between">
        <div className="hidden min-w-0 lg:block">
          <div className="truncate text-[13px] font-medium">{user}</div>
          <div className="text-[12px] text-faint">{role}</div>
        </div>
        <form action={logout}>
          <button type="submit" title="Выйти" className={buttonClass("ghost", "sm", "!w-9 !px-0")}>
            <LogOut className="size-4" aria-hidden /><span className="sr-only">Выйти</span>
          </button>
        </form>
      </div>
    </aside>
  );
}

export function MobileNav({ shop, user, role, logout }: Props) {
  const active = useActive();
  const menu = useRef<HTMLDialogElement>(null);
  const tab = (href: string, label: string, Icon: typeof Car) => (
    <Link href={href} aria-current={active(href) ? "page" : undefined}
      className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px]", active(href) ? "font-medium text-accent" : "text-muted")}>
      <Icon className="size-5" strokeWidth={1.8} aria-hidden />{label}
    </Link>
  );
  const inMenu = ITEMS.filter((i) => ["/customers", "/history", "/settings"].includes(i.href));
  return (
    <>
      <header className="flex h-13 items-center gap-2.5 border-b border-line bg-surface px-4 md:hidden">
        <LogoMark className="size-6" />
        <span className="truncate font-semibold">{shop}</span>
      </header>
      <nav aria-label="Разделы" className="fixed inset-x-0 bottom-0 z-40 grid h-[calc(60px+env(safe-area-inset-bottom))] grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {tab("/dashboard", "Главная", LayoutGrid)}
        {tab("/vehicles", "Авто", Car)}
        <Link href="/inspections/new" className="flex flex-col items-center justify-center gap-0.5 text-[11px] text-muted">
          <span className="grid h-7 w-11 place-items-center rounded-lg bg-accent text-white"><Plus className="size-4" aria-hidden /></span>
          <span className="sr-only">Новая </span>Осмотр
        </Link>
        {tab("/inspections", "Отчёты", ClipboardCheck)}
        <button type="button" onClick={() => menu.current?.showModal()}
          className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px]", inMenu.some((i) => active(i.href)) ? "font-medium text-accent" : "text-muted")}>
          <Menu className="size-5" strokeWidth={1.8} aria-hidden />Ещё
        </button>
      </nav>
      <dialog ref={menu} onClick={(e) => { if (e.target === menu.current) menu.current.close(); }}
        className="animate-rise mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-surface p-0 text-ink">
        <div className="p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between px-2 pb-2">
            <div><div className="font-medium">{user}</div><div className="text-[12px] text-faint">{role}</div></div>
            <button type="button" onClick={() => menu.current?.close()} className={buttonClass("ghost", "md", "!w-10 !px-0")}>
              <X className="size-5" aria-hidden /><span className="sr-only">Закрыть меню</span>
            </button>
          </div>
          {inMenu.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => menu.current?.close()} className="flex h-12 items-center gap-3 rounded-md px-2 text-[15px] hover:bg-sunken">
              <Icon className="size-5 text-muted" strokeWidth={1.8} aria-hidden />{label}
            </Link>
          ))}
          <form action={logout}>
            <button type="submit" className="flex h-12 w-full items-center gap-3 rounded-md px-2 text-[15px] hover:bg-sunken">
              <LogOut className="size-5 text-muted" strokeWidth={1.8} aria-hidden />Выйти
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
