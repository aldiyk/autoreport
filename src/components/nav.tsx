"use client";
import { Car, ClipboardCheck, History, LayoutGrid, LogOut, Menu, Plus, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { LogoMark } from "./logo";
import { Avatar } from "./ui";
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

export function Sidebar() {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[84px] shrink-0 py-3 pl-3 md:block lg:w-[244px] print:hidden">
      <div className="glass flex h-full flex-col rounded-2xl">
        <div className="flex h-16 shrink-0 items-center justify-center gap-2.5 lg:justify-start lg:px-4">
          <LogoMark className="size-9" />
          <span className="hidden text-[16px] font-semibold tracking-[-0.015em] lg:block">AutoReport</span>
        </div>
        <nav aria-label="Разделы" className="flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 pt-2 pb-3">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const on = active(href);
            return (
              <Link key={href} href={href} title={label} aria-current={on ? "page" : undefined}
                className={cn("relative flex h-10 items-center justify-center gap-3 rounded-lg transition-colors lg:justify-start lg:px-3",
                  on ? "bg-surface font-medium text-ink shadow-[0_0_0_1px_var(--color-line),0_6px_14px_-10px_rgb(24_33_47/0.4)]" : "text-muted hover:bg-white/70 hover:text-ink")}>
                {on && <span aria-hidden className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-brand" />}
                <Icon className={cn("size-[18px] shrink-0", on && "text-accent")} strokeWidth={1.75} aria-hidden />
                <span className="sr-only truncate lg:not-sr-only">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

/** Шапка на планшете и компьютере: раздел, автосервис, главное действие и профиль. */
export function TopBar({ shop, user, role, logout }: Props) {
  const active = useActive();
  const section = ITEMS.find((item) => active(item.href));
  return (
    <header className="sticky top-0 z-30 hidden px-6 pt-3 md:block lg:px-8 print:hidden">
      <div className="glass mx-auto flex h-16 w-full max-w-[1180px] items-center gap-3 rounded-2xl pr-2.5 pl-4">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] leading-tight font-semibold">{section?.label ?? "AutoReport"}</div>
          <div className="truncate text-[12px] text-faint">{shop}</div>
        </div>
        <Link href="/inspections/new" className={buttonClass("primary")}>
          <Plus className="size-4" aria-hidden />Новая диагностика
        </Link>
        <div className="flex items-center gap-2.5 border-l border-line-strong/60 pl-3">
          <Avatar name={user} />
          <div className="hidden min-w-0 lg:block">
            <div className="max-w-40 truncate text-[13px] leading-tight font-medium">{user}</div>
            <div className="text-[12px] text-faint">{role}</div>
          </div>
          <form action={logout}>
            <button type="submit" title="Выйти" className={buttonClass("ghost", "md", "!w-9 !px-0")}>
              <LogOut className="size-4" aria-hidden /><span className="sr-only">Выйти</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function MobileNav({ shop, user, role, logout }: Props) {
  const active = useActive();
  const menu = useRef<HTMLDialogElement>(null);
  const section = ITEMS.find((item) => active(item.href));
  const tab = (href: string, label: string, Icon: typeof Car) => (
    <Link href={href} aria-current={active(href) ? "page" : undefined}
      className={cn("flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px]", active(href) ? "bg-accent-soft font-medium text-accent" : "text-muted")}>
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />{label}
    </Link>
  );
  const inMenu = ITEMS.filter((i) => ["/customers", "/history", "/settings"].includes(i.href));
  return (
    <>
      <header className="glass sticky top-0 z-30 flex h-14 items-center gap-2.5 border-x-0 border-t-0 px-4 md:hidden print:hidden">
        <LogoMark className="size-8" />
        <div className="min-w-0">
          <div className="truncate text-[14px] leading-tight font-semibold">{shop}</div>
          <div className="truncate text-[12px] text-faint">{section?.label ?? "AutoReport"}</div>
        </div>
      </header>
      <nav aria-label="Разделы" className="glass fixed inset-x-2 bottom-[calc(8px+env(safe-area-inset-bottom))] z-40 grid h-[62px] grid-cols-5 gap-0.5 rounded-2xl p-1 shadow-float md:hidden print:hidden">
        {tab("/dashboard", "Главная", LayoutGrid)}
        {tab("/vehicles", "Авто", Car)}
        <Link href="/inspections/new" className="flex flex-col items-center justify-center gap-0.5 text-[11px] text-muted">
          <span className="grid h-7 w-11 place-items-center rounded-lg bg-linear-to-b from-[#4d6f9f] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_6px_12px_-6px_rgb(69_102_150/0.8)]"><Plus className="size-4" aria-hidden /></span>
          <span className="sr-only">Новая </span>Осмотр
        </Link>
        {tab("/inspections", "Отчёты", ClipboardCheck)}
        <button type="button" onClick={() => menu.current?.showModal()}
          className={cn("flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px]", inMenu.some((i) => active(i.href)) ? "bg-accent-soft font-medium text-accent" : "text-muted")}>
          <Menu className="size-5" strokeWidth={1.75} aria-hidden />Ещё
        </button>
      </nav>
      <dialog ref={menu} onClick={(e) => { if (e.target === menu.current) menu.current.close(); }}
        className="mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-surface p-0 text-ink shadow-float">
        <div className="p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 px-2 pb-2">
            <Avatar name={user} />
            <div className="min-w-0 flex-1"><div className="truncate font-medium">{user}</div><div className="text-[12px] text-faint">{role}</div></div>
            <button type="button" onClick={() => menu.current?.close()} className={buttonClass("ghost", "md", "!w-10 !px-0")}>
              <X className="size-5" aria-hidden /><span className="sr-only">Закрыть меню</span>
            </button>
          </div>
          {inMenu.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => menu.current?.close()} className="flex h-12 items-center gap-3 rounded-lg px-2 text-[15px] hover:bg-sunken">
              <Icon className="size-5 text-muted" strokeWidth={1.75} aria-hidden />{label}
            </Link>
          ))}
          <form action={logout}>
            <button type="submit" className="flex h-12 w-full items-center gap-3 rounded-lg px-2 text-[15px] hover:bg-sunken">
              <LogOut className="size-5 text-muted" strokeWidth={1.75} aria-hidden />Выйти
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
