import "server-only";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { formatPlate } from "@/lib/format";
import { normalizePlate, normalizeVin } from "@/lib/normalize";
import type { customerSchema, vehicleSchema } from "@/lib/validation";
import type { Ctx } from "../context";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "./audit";
import { PAGE_SIZE } from "./customers";

type VehicleInput = z.output<typeof vehicleSchema>;
type Owner = { customerId: string } | { newCustomer: z.output<typeof customerSchema> };

export const VEHICLE_SORTS = {
  visit: "По последнему визиту",
  plate: "По госномеру",
  make: "По марке",
  year: "Сначала новые по году",
  mileage: "По пробегу",
  created: "Недавно добавленные",
} as const;
export type VehicleSort = keyof typeof VEHICLE_SORTS;

const ORDER: Record<VehicleSort, Prisma.VehicleOrderByWithRelationInput[]> = {
  visit: [{ lastVisitAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  plate: [{ plate: "asc" }],
  make: [{ make: "asc" }, { model: "asc" }],
  year: [{ year: "desc" }],
  mileage: [{ mileage: "desc" }],
  created: [{ createdAt: "desc" }],
};

export const VEHICLE_FILTERS = {
  open: "Есть невыполненные рекомендации",
  pending: "Ждут решения клиента",
  approved: "Есть согласованные работы",
} as const;
export type VehicleFilter = keyof typeof VEHICLE_FILTERS;

const openRecommendation = (extra: Prisma.RecommendationWhereInput = {}): Prisma.VehicleWhereInput => ({
  inspections: { some: { status: "PUBLISHED", recommendations: { some: { workItem: null, ...extra } } } },
});

function searchWhere(q: string): Prisma.VehicleWhereInput {
  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const plate = normalizePlate(q);
  return {
    OR: [
      ...(plate ? [{ plate: { contains: plate } }, { vin: { contains: normalizeVin(q) } }] : []),
      // «Toyota Camry»: каждое слово должно найтись в марке или модели
      {
        AND: tokens.map((t) => ({
          OR: [
            { make: { contains: t, mode: "insensitive" as const } },
            { model: { contains: t, mode: "insensitive" as const } },
          ],
        })),
      },
    ],
  };
}

/** Что нужно карточке автомобиля: владелец и невыполненные рекомендации опубликованных отчётов. */
export const vehicleCardInclude = {
  customer: { select: { id: true, name: true } },
  inspections: {
    where: { status: "PUBLISHED" },
    select: { recommendations: { where: { workItem: null }, select: { decision: true } } },
  },
} satisfies Prisma.VehicleInclude;
export type VehicleCardRow = Prisma.VehicleGetPayload<{ include: typeof vehicleCardInclude }>;

export async function listVehicles(
  ctx: Ctx,
  query: { q?: string; make?: string; filter?: string; sort?: string; page?: number; pageSize?: number },
) {
  const q = query.q?.trim();
  const and: Prisma.VehicleWhereInput[] = [];
  if (q) and.push(searchWhere(q));
  if (query.make) and.push({ make: query.make });
  if (query.filter === "open") and.push(openRecommendation());
  if (query.filter === "pending") and.push(openRecommendation({ decision: null }));
  if (query.filter === "approved") and.push(openRecommendation({ decision: "APPROVED" }));
  const where: Prisma.VehicleWhereInput = { organizationId: ctx.orgId, AND: and };
  const size = query.pageSize ?? PAGE_SIZE;
  const total = await db.vehicle.count({ where });
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, query.page || 1), pages);
  const sort = query.sort && query.sort in ORDER ? (query.sort as VehicleSort) : "visit";
  const rows = await db.vehicle.findMany({
    where,
    orderBy: [...ORDER[sort], { id: "asc" }],
    skip: (page - 1) * size,
    take: size,
    include: vehicleCardInclude,
  });
  return { rows, total, pages, page, sort };
}

export async function listMakes(ctx: Ctx) {
  const rows = await db.vehicle.findMany({ where: { organizationId: ctx.orgId }, select: { make: true }, distinct: ["make"], orderBy: { make: "asc" } });
  return rows.map((r) => r.make);
}

export async function getVehicle(ctx: Ctx, id: string) {
  const vehicle = await db.vehicle.findFirst({ where: { id, organizationId: ctx.orgId }, include: { customer: true } });
  if (!vehicle) throw new NotFoundError("Автомобиль не найден");
  return vehicle;
}

/** Карточка автомобиля: диагностики, рекомендации и выполненные работы хранятся и отдаются раздельно. */
export async function getVehicleCard(ctx: Ctx, id: string) {
  const vehicle = await getVehicle(ctx, id);
  const scope = { organizationId: ctx.orgId, vehicleId: id };
  const [inspections, recommendations, workOrders] = await Promise.all([
    db.inspection.findMany({
      where: scope,
      orderBy: [{ date: "desc" }, { number: "desc" }],
      include: {
        items: { select: { category: true, status: true } },
        defects: { select: { category: true, severity: true, recommendation: { select: { workItem: { select: { restoredSystem: true } } } } } },
      },
    }),
    db.recommendation.findMany({
      where: { organizationId: ctx.orgId, inspection: { vehicleId: id, status: "PUBLISHED" } },
      orderBy: [{ inspection: { date: "desc" } }, { createdAt: "asc" }],
      include: {
        defect: { select: { title: true, severity: true, category: true } },
        inspection: { select: { id: true, number: true, date: true } },
        workItem: { include: { workOrder: { select: { performedAt: true } } } },
      },
    }),
    db.workOrder.findMany({
      where: scope,
      orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
      include: { items: { orderBy: { position: "asc" } } },
    }),
  ]);
  return { vehicle, inspections, recommendations, workOrders };
}

async function ensureUnique(ctx: Ctx, input: VehicleInput, exceptId?: string) {
  const not = exceptId ? { id: exceptId } : undefined;
  if (await db.vehicle.findFirst({ where: { organizationId: ctx.orgId, plate: input.plate, NOT: not }, select: { id: true } }))
    throw new AppError("Проверьте поля формы", { plate: `Автомобиль с номером ${formatPlate(input.plate)} уже есть` });
  if (input.vin && (await db.vehicle.findFirst({ where: { organizationId: ctx.orgId, vin: input.vin, NOT: not }, select: { id: true } })))
    throw new AppError("Проверьте поля формы", { vin: "Автомобиль с таким VIN уже есть" });
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export async function createVehicle(ctx: Ctx, input: VehicleInput, owner: Owner) {
  await ensureUnique(ctx, input);
  try {
    return await db.$transaction(async (tx) => {
      let customerId: string;
      if ("newCustomer" in owner) {
        const customer = await tx.customer.create({ data: { ...owner.newCustomer, organizationId: ctx.orgId } });
        customerId = customer.id;
        await audit(tx, ctx.orgId, {
          userId: ctx.userId, action: "customer.created", entityType: "Customer", entityId: customer.id,
          summary: `Добавлен клиент ${customer.name}`,
        });
      } else {
        const customer = await tx.customer.findFirst({ where: { id: owner.customerId, organizationId: ctx.orgId } });
        if (!customer) throw new AppError("Проверьте поля формы", { customerId: "Выберите владельца из списка" });
        customerId = customer.id;
      }
      const vehicle = await tx.vehicle.create({ data: { ...input, organizationId: ctx.orgId, customerId } });
      await audit(tx, ctx.orgId, {
        userId: ctx.userId, action: "vehicle.created", entityType: "Vehicle", entityId: vehicle.id,
        summary: `Добавлен автомобиль ${vehicle.make} ${vehicle.model}, ${formatPlate(vehicle.plate)}`,
      });
      return vehicle;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new AppError("Такой автомобиль уже есть");
    throw e;
  }
}

export async function updateVehicle(ctx: Ctx, id: string, input: VehicleInput, customerId: string) {
  await getVehicle(ctx, id);
  const owner = await db.customer.findFirst({ where: { id: customerId, organizationId: ctx.orgId }, select: { id: true } });
  if (!owner) throw new AppError("Проверьте поля формы", { customerId: "Выберите владельца из списка" });
  await ensureUnique(ctx, input, id);
  try {
    await db.vehicle.updateMany({ where: { id, organizationId: ctx.orgId }, data: { ...input, customerId } });
  } catch (e) {
    if (isUniqueViolation(e)) throw new AppError("Такой автомобиль уже есть");
    throw e;
  }
}
