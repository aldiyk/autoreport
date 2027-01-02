import { Plus, SearchX, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchInput } from "@/components/filters";
import { Avatar, Card, EmptyState, LinkButton, PageHeader, Pagination } from "@/components/ui";
import { countOf, formatDate, formatPhone } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { listCustomers } from "@/server/services/customers";

export const metadata: Metadata = { title: "Клиенты" };

const columns = "sm:grid sm:grid-cols-[minmax(0,1.5fr)_180px_130px_130px] sm:items-center sm:gap-4";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const session = await requireSession();
  const { q, page } = await searchParams;
  const result = await listCustomers(session, { q, page: Number(page) });
  return (
    <>
      <PageHeader title="Клиенты" actions={<LinkButton href="/customers/new" variant="primary"><Plus className="size-4" aria-hidden />Добавить клиента</LinkButton>} />
      <div className="mb-3 flex max-w-md"><SearchInput placeholder="Имя или телефон" /></div>
      <Card className="overflow-hidden">
        {result.rows.length ? (
          <>
            <div aria-hidden className={`list-head hidden px-5 py-2 ${columns}`}>
              <span className="pl-12">Имя</span><span>Телефон</span><span>Автомобили</span><span>Последний визит</span>
            </div>
            <ul className="divide-y divide-line">
              {result.rows.map((c) => (
                <li key={c.id}>
                  <Link href={`/customers/${c.id}`} className={`block px-4 py-3 transition-colors hover:bg-canvas sm:px-5 ${columns}`}>
                    <span className="flex min-w-0 items-center gap-3"><Avatar name={c.name} /><span className="truncate font-medium">{c.name}</span></span>
                    <span className="num mt-1 block pl-12 text-muted sm:mt-0 sm:pl-0">{formatPhone(c.phone)}</span>
                    <span className="num mt-1 ml-12 inline-block text-[12px] text-faint sm:mt-0 sm:ml-0 sm:block sm:text-[14px] sm:text-muted">{countOf(c.vehicleCount, ["автомобиль", "автомобиля", "автомобилей"])}</span>
                    <span className="num ml-3 text-[12px] text-faint sm:ml-0 sm:text-[14px] sm:text-muted">
                      {c.lastVisitAt ? <><span className="sm:hidden">визит: </span>{formatDate(c.lastVisitAt)}</> : <><span className="sm:hidden">визитов </span>не было</>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination {...result} params={{ q }} path="/customers" />
          </>
        ) : q ? (
          <EmptyState icon={SearchX} title="Никого не нашли" text="Проверьте имя или часть номера телефона." />
        ) : (
          <EmptyState icon={Users} title="Клиентов пока нет" text="Добавьте первого клиента, затем его автомобиль." action={<LinkButton href="/customers/new" variant="primary">Добавить клиента</LinkButton>} />
        )}
      </Card>
    </>
  );
}
