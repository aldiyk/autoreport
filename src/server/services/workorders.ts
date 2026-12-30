import "server-only";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { formatPlate, toDateInput } from "@/lib/format";
import { normalizePlate } from "@/lib/normalize";
import type { workOrderSchema } from "@/lib/validation";
import type { Ctx } from "../context";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "./audit";
import { PAGE_SIZE } from "./customers";

type WorkOrderInput = z.output<typeof workOrderSchema>;

/** Рекомендации автомобиля, по которым работы ещё не выполнены. */
export const openRecommendations = (ctx: Ctx, vehicleId: string) =>
  db.recommendation.findMany({
    where: { organizationId: ctx.orgId, workItem: null, inspection: { vehicleId, status: "PUBLISHED" } },
    orderBy: [{ inspection: { date: "desc" } }, { createdAt: "asc" }],
    include: {
      defect: { select: { title: true, severity: true, category: true } },
      inspection: {
        select: {
          id: true, number: true, date: true,
          items: { where: { status: { in: ["ATTENTION", "REPAIR"] } }, orderBy: { position: "asc" }, select: { category: true, name: true } },
        },
      },
    },
  });

export async function createWorkOrder(ctx: Ctx, vehicleId: string, input: WorkOrderInput) {
  return db.$transaction(async (tx) => {
    const locked = await tx.vehicle.updateMany({ where: { id: vehicleId, organizationId: ctx.orgId }, data: { updatedAt: new Date() } });
    if (!locked.count) throw new NotFoundError("Автомобиль не найден");

    const ids = input.items.flatMap((i) => (i.recommendationId ? [i.recommendationId] : []));
    if (new Set(ids).size !== ids.length) throw new AppError("Одна рекомендация указана дважды");
    const scope = { id: { in: ids }, organizationId: ctx.orgId, inspection: { vehicleId, status: "PUBLISHED" as const } };
    const inspections = await tx.recommendation.findMany({ where: scope, select: { inspectionId: true }, distinct: ["inspectionId"] });
    // Блокируем отчёты: клиент не изменит решение, пока мы фиксируем выполнение
    await tx.inspection.updateMany({ where: { id: { in: inspections.map((i) => i.inspectionId) } }, data: { updatedAt: new Date() } });
    const recommendations = await tx.recommendation.findMany({ where: { ...scope, workItem: null } });
    if (recommendations.length !== ids.length) throw new AppError("Часть работ уже отмечена выполненной. Обновите страницу.");
    if (!input.confirmUnapproved && recommendations.some((r) => r.decision !== "APPROVED"))
      throw new AppError("Есть работы без согласия клиента. Подтвердите, что он согласовал их лично.", {
        confirmUnapproved: "Требуется подтверждение",
      });

    const vehicle = await tx.vehicle.findFirstOrThrow({ where: { id: vehicleId, organizationId: ctx.orgId } });
    const workOrder = await tx.workOrder.create({
      data: {
        organizationId: ctx.orgId, vehicleId, performedAt: input.performedAt, mileage: input.mileage,
        comment: input.comment, createdById: ctx.userId,
      },
    });
    await tx.workOrderItem.createMany({
      data: input.items.map((item, position) => ({ ...item, organizationId: ctx.orgId, workOrderId: workOrder.id, position })),
    });
    await tx.vehicle.update({
      where: { id: vehicleId },
      data: {
        mileage: Math.max(vehicle.mileage, input.mileage),
        lastVisitAt: vehicle.lastVisitAt && vehicle.lastVisitAt > input.performedAt ? vehicle.lastVisitAt : input.performedAt,
      },
    });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "workorder.created", entityType: "Vehicle", entityId: vehicleId,
      summary: `Выполнены работы (${input.items.length}) ${toDateInput(input.performedAt).split("-").reverse().join(".")}: ${vehicle.make} ${vehicle.model}, ${formatPlate(vehicle.plate)}`,
    });
    return workOrder;
  });
}

export async function listWorkOrders(ctx: Ctx, query: { q?: string; page?: number }) {
  const q = query.q?.trim();
  const plate = q ? normalizePlate(q) : "";
  const where: Prisma.WorkOrderWhereInput = {
    organizationId: ctx.orgId,
    ...(q && {
      OR: [
        ...(plate ? [{ vehicle: { plate: { contains: plate } } }] : []),
        { vehicle: { make: { contains: q, mode: "insensitive" } } },
        { vehicle: { model: { contains: q, mode: "insensitive" } } },
        { items: { some: { title: { contains: q, mode: "insensitive" } } } },
        { items: { some: { parts: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const total = await db.workOrder.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, query.page || 1), pages);
  const rows = await db.workOrder.findMany({
    where,
    orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      vehicle: { select: { id: true, make: true, model: true, plate: true } },
      items: { orderBy: { position: "asc" } },
    },
  });
  return { rows, total, pages, page };
}
