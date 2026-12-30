import "server-only";
import type { z } from "zod";
import type { organizationSchema } from "@/lib/validation";
import type { Ctx } from "../context";
import { db } from "../db";
import { AppError } from "../errors";
import { processImage } from "../images";
import { newStorageKey, storage } from "../storage";
import { audit } from "./audit";

function requireOwner(ctx: Ctx) {
  if (ctx.role !== "OWNER") throw new AppError("Настройки автосервиса может менять только владелец");
}

export async function getOrganization(ctx: Ctx) {
  const org = await db.organization.findUniqueOrThrow({
    where: { id: ctx.orgId },
    include: { attachments: { where: { kind: "LOGO" }, select: { id: true } } },
  });
  return { ...org, logoId: org.attachments[0]?.id ?? null };
}

export async function updateOrganization(ctx: Ctx, input: z.output<typeof organizationSchema>) {
  requireOwner(ctx);
  await db.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: ctx.orgId }, data: input });
    await audit(tx, ctx.orgId, {
      userId: ctx.userId, action: "settings.updated", entityType: "Organization", entityId: ctx.orgId,
      summary: "Обновлены настройки автосервиса",
    });
  });
}

export async function setLogo(ctx: Ctx, file: Buffer) {
  requireOwner(ctx);
  const image = await processImage(file, { maxSide: 512, format: "png" });
  const storageKey = newStorageKey(ctx.orgId, image.ext);
  await storage.put(storageKey, image.data);
  await replaceLogo(ctx, { storageKey, mimeType: image.mimeType, size: image.data.length, width: image.width, height: image.height });
}

export async function removeLogo(ctx: Ctx) {
  requireOwner(ctx);
  await replaceLogo(ctx, null);
}

async function replaceLogo(ctx: Ctx, data: { storageKey: string; mimeType: string; size: number; width: number; height: number } | null) {
  const old = await db.$transaction(async (tx) => {
    const previous = await tx.attachment.findMany({ where: { organizationId: ctx.orgId, kind: "LOGO" } });
    await tx.attachment.deleteMany({ where: { organizationId: ctx.orgId, kind: "LOGO" } });
    if (data) await tx.attachment.create({ data: { ...data, organizationId: ctx.orgId, kind: "LOGO" } });
    return previous;
  });
  await Promise.all(old.map((a) => storage.delete(a.storageKey)));
}

export const listTeam = (ctx: Ctx) =>
  db.membership.findMany({
    where: { organizationId: ctx.orgId },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    include: { user: { select: { name: true, email: true } } },
  });
