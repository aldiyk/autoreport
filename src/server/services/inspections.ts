import "server-only";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { ItemStatus, SystemCategory } from "@/generated/prisma/enums";
import { CHECKLIST } from "@/lib/checklist";
import { formatPlate } from "@/lib/format";
import { normalizePlate } from "@/lib/normalize";
import type { defectSchema, inspectionInfoSchema } from "@/lib/validation";
import type { Ctx } from "../context";
import { db, type Tx } from "../db";
import { AppError, NotFoundError } from "../errors";
import { storage } from "../storage";
import { createToken } from "../tokens";
import { audit } from "./audit";
import { PAGE_SIZE } from "./customers";

type Info = z.output<typeof inspectionInfoSchema>;
type DefectInput = z.output<typeof defectSchema>;

export const INSPECTION_FILTERS = {
  draft: "Черновики",
  published: "Опубликованные",
  pending: "Ждут решения",
  decided: "Решения получены",
} as const;

export const awaitingDecision: Prisma.InspectionWhereInput = {
  status: "PUBLISHED",
  recommendations: { some: { decision: null, workItem: null } },
};

export async function listInspections(ctx: Ctx, query: { q?: string; status?: string; page?: number }) {
  const and: Prisma.InspectionWhereInput[] = [];
  const q = query.q?.trim();
  if (q) {
    const plate = normalizePlate(q);
    and.push({
      vehicle: {
        OR: [
          ...(plate ? [{ plate: { contains: plate } }] : []),
          { make: { contains: q, mode: "insensitive" } },
          { model: { contains: q, mode: "insensitive" } },
          { customer: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
    });
  }
  if (query.status === "draft") and.push({ status: "DRAFT" });
  if (query.status === "published") and.push({ status: "PUBLISHED" });
  if (query.status === "pending") and.push(awaitingDecision);
  if (query.status === "decided")
    and.push({ status: "PUBLISHED", recommendations: { some: { decision: { not: null } }, none: { decision: null, workItem: null } } });
  const where: Prisma.InspectionWhereInput = { organizationId: ctx.orgId, AND: and };
  const total = await db.inspection.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, query.page || 1), pages);
  const rows = await db.inspection.findMany({
    where,
    orderBy: [{ date: "desc" }, { number: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: listInclude,
  });
  return { rows, total, pages, page };
}

export const listInclude = {
  vehicle: { select: { id: true, make: true, model: true, plate: true, customer: { select: { name: true } } } },
  recommendations: { select: { decision: true, estimatedCost: true, workItem: { select: { id: true } } } },
  items: { select: { category: true, status: true } },
  defects: { select: { category: true, severity: true, recommendation: { select: { workItem: { select: { restoredSystem: true } } } } } },
} satisfies Prisma.InspectionInclude;
export type InspectionListRow = Prisma.InspectionGetPayload<{ include: typeof listInclude }>;

export const fullInclude = {
  vehicle: { include: { customer: true } },
  items: { orderBy: { position: "asc" } },
  defects: {
    orderBy: { createdAt: "asc" },
    include: {
      attachments: { orderBy: { createdAt: "asc" } },
      recommendation: {
        include: {
          approvals: { orderBy: { createdAt: "desc" } },
          workItem: { include: { workOrder: { select: { performedAt: true } } } },
        },
      },
    },
  },
} satisfies Prisma.InspectionInclude;
export type FullInspection = Prisma.InspectionGetPayload<{ include: typeof fullInclude }>;

export async function getInspection(ctx: Ctx, id: string): Promise<FullInspection> {
  const inspection = await db.inspection.findFirst({ where: { id, organizationId: ctx.orgId }, include: fullInclude });
  if (!inspection) throw new NotFoundError("Диагностика не найдена");
  return inspection;
}

export async function createDraft(ctx: Ctx, vehicleId: string, info: Info) {
  return db.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.findFirst({ where: { id: vehicleId, organizationId: ctx.orgId } });
    if (!vehicle) throw new NotFoundError("Автомобиль не найден");
    // Атомарный счётчик: номера не повторяются при одновременной работе мастеров
    const { inspectionSeq } = await tx.organization.update({
      where: { id: ctx.orgId },
      data: { inspectionSeq: { increment: 1 } },
      select: { inspectionSeq: true },
    });
    const inspection = await tx.inspection.create({
      data: { ...info, organizationId: ctx.orgId, vehicleId, number: inspectionSeq, createdById: ctx.userId },
    });
    let position = 0;
    await tx.inspectionItem.createMany({
      data: CHECKLIST.flatMap((g) =>
        g.items.map((item) => ({
          organizationId: ctx.orgId, inspectionId: inspection.id, category: g.category,
          key: item.key, name: item.name, position: position++,
        })),
      ),
    });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "inspection.created", entityType: "Inspection", entityId: inspection.id,
      summary: `Начата диагностика №${inspectionSeq}: ${vehicle.make} ${vehicle.model}, ${formatPlate(vehicle.plate)}`,
    });
    return inspection;
  });
}

/**
 * Блокирует строку черновика до конца транзакции: пока мы меняем отчёт,
 * никто не сможет одновременно его опубликовать.
 */
export async function lockDraft(tx: Tx, ctx: Ctx, id: string) {
  const { count } = await tx.inspection.updateMany({
    where: { id, organizationId: ctx.orgId, status: "DRAFT" },
    data: { updatedAt: new Date() },
  });
  if (!count) throw new AppError("Отчёт уже опубликован или удалён — изменить его нельзя");
}

export async function updateDraftInfo(ctx: Ctx, id: string, info: Info) {
  await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, id);
    await tx.inspection.updateMany({ where: { id, organizationId: ctx.orgId }, data: info });
  });
}

export async function setItemStatus(ctx: Ctx, inspectionId: string, itemId: string, status: ItemStatus) {
  await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, inspectionId);
    const { count } = await tx.inspectionItem.updateMany({
      where: { id: itemId, inspectionId, organizationId: ctx.orgId },
      data: { status },
    });
    if (!count) throw new NotFoundError("Пункт проверки не найден");
  });
}

/** Мастер сам подтверждает, что всё остальное в разделе он проверил и оно исправно. */
export async function markRemainingOk(ctx: Ctx, inspectionId: string, category: SystemCategory) {
  await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, inspectionId);
    await tx.inspectionItem.updateMany({
      where: { inspectionId, organizationId: ctx.orgId, category, status: "NOT_CHECKED" },
      data: { status: "OK" },
    });
  });
}

export async function saveDefect(ctx: Ctx, inspectionId: string, defectId: string | null, input: DefectInput) {
  const { recommendation: text, estimatedCost, ...fields } = input;
  return db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, inspectionId);
    if (defectId) {
      const { count } = await tx.defect.updateMany({ where: { id: defectId, inspectionId, organizationId: ctx.orgId }, data: fields });
      if (!count) throw new NotFoundError("Неисправность не найдена");
      await tx.recommendation.updateMany({ where: { defectId, organizationId: ctx.orgId }, data: { text, estimatedCost } });
      return defectId;
    }
    if ((await tx.defect.count({ where: { inspectionId } })) >= 60) throw new AppError("В одном отчёте не больше 60 неисправностей");
    const defect = await tx.defect.create({ data: { ...fields, inspectionId, organizationId: ctx.orgId } });
    await tx.recommendation.create({
      data: { organizationId: ctx.orgId, inspectionId, defectId: defect.id, text, estimatedCost },
    });
    return defect.id;
  });
}

export async function deleteDefect(ctx: Ctx, inspectionId: string, defectId: string) {
  const keys = await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, inspectionId);
    const photos = await tx.attachment.findMany({ where: { defectId, organizationId: ctx.orgId, defect: { inspectionId } } });
    const { count } = await tx.defect.deleteMany({ where: { id: defectId, inspectionId, organizationId: ctx.orgId } });
    if (!count) throw new NotFoundError("Неисправность не найдена");
    return photos.map((p) => p.storageKey);
  });
  await Promise.all(keys.map((k) => storage.delete(k)));
}

export async function publishInspection(ctx: Ctx, id: string) {
  return db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, id);
    const inspection = await tx.inspection.findFirstOrThrow({
      where: { id, organizationId: ctx.orgId },
      include: { vehicle: true, items: { select: { status: true } }, _count: { select: { defects: true } } },
    });
    if (inspection._count.defects === 0 && inspection.items.every((i) => i.status === "NOT_CHECKED"))
      throw new AppError("Отчёт пустой: отметьте проверенные пункты или добавьте неисправность");
    // После возврата в черновик ссылка сохраняется, чтобы уже отправленное клиенту сообщение работало
    const publicToken = inspection.publicToken ?? createToken();
    await tx.inspection.update({ where: { id }, data: { status: "PUBLISHED", publicToken, publishedAt: new Date() } });
    const { vehicle } = inspection;
    await tx.vehicle.update({
      where: { id: vehicle.id },
      data: {
        mileage: Math.max(vehicle.mileage, inspection.mileage),
        lastVisitAt: vehicle.lastVisitAt && vehicle.lastVisitAt > inspection.date ? vehicle.lastVisitAt : inspection.date,
      },
    });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "inspection.published", entityType: "Inspection", entityId: id,
      summary: `Опубликован отчёт №${inspection.number}: ${vehicle.make} ${vehicle.model}, ${formatPlate(vehicle.plate)}`,
    });
    return publicToken;
  });
}

async function lockPublished(tx: Tx, ctx: Ctx, id: string) {
  const { count } = await tx.inspection.updateMany({
    where: { id, organizationId: ctx.orgId, status: "PUBLISHED" },
    data: { updatedAt: new Date() },
  });
  if (!count) throw new NotFoundError("Опубликованный отчёт не найден");
  return tx.inspection.findFirstOrThrow({ where: { id, organizationId: ctx.orgId } });
}

/** Вернуть в черновик можно, только пока клиент ничего не решил и работы не выполнялись. */
export async function unpublishInspection(ctx: Ctx, id: string) {
  await db.$transaction(async (tx) => {
    const inspection = await lockPublished(tx, ctx, id);
    const locked = await tx.recommendation.count({
      where: { inspectionId: id, organizationId: ctx.orgId, OR: [{ approvals: { some: {} } }, { workItem: { isNot: null } }] },
    });
    if (locked) throw new AppError("Клиент уже принял решение или работы выполнены — отчёт изменить нельзя. Создайте новую диагностику.");
    await tx.inspection.update({ where: { id }, data: { status: "DRAFT", publishedAt: null, viewedAt: null } });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "inspection.unpublished", entityType: "Inspection", entityId: id,
      summary: `Отчёт №${inspection.number} возвращён в черновик`,
    });
  });
}

/** Старая ссылка перестаёт открываться сразу. */
export async function regenerateLink(ctx: Ctx, id: string) {
  await db.$transaction(async (tx) => {
    const inspection = await lockPublished(tx, ctx, id);
    await tx.inspection.update({ where: { id }, data: { publicToken: createToken(), viewedAt: null } });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "inspection.link_regenerated", entityType: "Inspection", entityId: id,
      summary: `Заменена клиентская ссылка отчёта №${inspection.number}`,
    });
  });
}

export async function deleteDraft(ctx: Ctx, id: string) {
  const keys = await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, id);
    const inspection = await tx.inspection.findFirstOrThrow({ where: { id, organizationId: ctx.orgId } });
    const photos = await tx.attachment.findMany({ where: { organizationId: ctx.orgId, defect: { inspectionId: id } } });
    await tx.inspection.delete({ where: { id } });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "inspection.deleted", entityType: "Inspection", entityId: id,
      summary: `Удалён черновик №${inspection.number}`,
    });
    return photos.map((p) => p.storageKey);
  });
  await Promise.all(keys.map((k) => storage.delete(k)));
}

