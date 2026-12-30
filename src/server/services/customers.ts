import "server-only";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { customerSchema } from "@/lib/validation";
import type { Ctx } from "../context";
import { db } from "../db";
import { NotFoundError } from "../errors";
import { audit } from "./audit";

export const PAGE_SIZE = 25;
type CustomerInput = z.output<typeof customerSchema>;

export async function listCustomers(ctx: Ctx, query: { q?: string; page?: number }) {
  const q = query.q?.trim();
  const phoneDigits = q?.replace(/\D/g, "");
  const where: Prisma.CustomerWhereInput = {
    organizationId: ctx.orgId,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        // «8 701…» и «+7 701…» — один и тот же номер
        ...(phoneDigits && phoneDigits.length >= 3 && /^[\d\s()+\-]+$/.test(q)
          ? [{ phone: { contains: phoneDigits.length > 10 || phoneDigits.startsWith("8") ? phoneDigits.slice(1) : phoneDigits } }]
          : []),
      ],
    }),
  };
  const total = await db.customer.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, query.page || 1), pages);
  const customers = await db.customer.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: { vehicles: { select: { lastVisitAt: true } } },
  });
  return {
    total,
    pages,
    page,
    rows: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      vehicleCount: c.vehicles.length,
      lastVisitAt: c.vehicles.reduce<Date | null>((max, v) => (v.lastVisitAt && (!max || v.lastVisitAt > max) ? v.lastVisitAt : max), null),
    })),
  };
}

export async function getCustomer(ctx: Ctx, id: string) {
  const customer = await db.customer.findFirst({
    where: { id, organizationId: ctx.orgId },
    include: { vehicles: { orderBy: [{ lastVisitAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] } },
  });
  if (!customer) throw new NotFoundError("Клиент не найден");
  return customer;
}

export const customerOptions = (ctx: Ctx) =>
  db.customer.findMany({ where: { organizationId: ctx.orgId }, select: { id: true, name: true, phone: true }, orderBy: { name: "asc" } });

export async function createCustomer(ctx: Ctx, input: CustomerInput) {
  return db.$transaction(async (tx) => {
    const customer = await tx.customer.create({ data: { ...input, organizationId: ctx.orgId } });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "customer.created", entityType: "Customer", entityId: customer.id,
      summary: `Добавлен клиент ${customer.name}`,
    });
    return customer;
  });
}

export async function updateCustomer(ctx: Ctx, id: string, input: CustomerInput) {
  const { count } = await db.customer.updateMany({ where: { id, organizationId: ctx.orgId }, data: input });
  if (!count) throw new NotFoundError("Клиент не найден");
}
