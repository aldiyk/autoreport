import "server-only";
import type { Ctx } from "../context";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { processImage } from "../images";
import { newStorageKey, storage } from "../storage";
import { isTokenShaped } from "../tokens";
import { lockDraft } from "./inspections";

export const MAX_PHOTOS_PER_DEFECT = 8;

export async function addDefectPhoto(ctx: Ctx, inspectionId: string, defectId: string, file: Buffer) {
  const exists = await db.defect.findFirst({ where: { id: defectId, inspectionId, organizationId: ctx.orgId }, select: { id: true } });
  if (!exists) throw new NotFoundError("Неисправность не найдена");
  const image = await processImage(file, { maxSide: 1920, format: "jpg" });
  const storageKey = newStorageKey(ctx.orgId, image.ext);
  await storage.put(storageKey, image.data);
  try {
    return await db.$transaction(async (tx) => {
      await lockDraft(tx, ctx, inspectionId);
      if ((await tx.attachment.count({ where: { defectId, organizationId: ctx.orgId } })) >= MAX_PHOTOS_PER_DEFECT)
        throw new AppError(`Не больше ${MAX_PHOTOS_PER_DEFECT} фотографий на неисправность`);
      return tx.attachment.create({
        data: {
          organizationId: ctx.orgId, kind: "DEFECT_PHOTO", defectId, storageKey,
          mimeType: image.mimeType, size: image.data.length, width: image.width, height: image.height,
        },
      });
    });
  } catch (e) {
    await storage.delete(storageKey);
    throw e;
  }
}

export async function deletePhoto(ctx: Ctx, inspectionId: string, attachmentId: string) {
  const key = await db.$transaction(async (tx) => {
    await lockDraft(tx, ctx, inspectionId);
    const photo = await tx.attachment.findFirst({ where: { id: attachmentId, organizationId: ctx.orgId, defect: { inspectionId } } });
    if (!photo) throw new NotFoundError("Фотография не найдена");
    await tx.attachment.delete({ where: { id: photo.id } });
    return photo.storageKey;
  });
  await storage.delete(key);
}

async function load(attachment: { storageKey: string; mimeType: string } | null) {
  if (!attachment) return null;
  try {
    return { data: await storage.get(attachment.storageKey), mimeType: attachment.mimeType };
  } catch {
    return null;
  }
}

export const readFileForStaff = async (ctx: Ctx, id: string) =>
  load(await db.attachment.findFirst({ where: { id, organizationId: ctx.orgId } }));

/** Клиент получает фото только из того опубликованного отчёта, чей токен у него есть. */
export async function readPublicPhoto(token: string, attachmentId: string) {
  if (!isTokenShaped(token)) return null;
  return load(
    await db.attachment.findFirst({
      where: { id: attachmentId, defect: { inspection: { publicToken: token, status: "PUBLISHED" } } },
    }),
  );
}

export async function readPublicLogo(token: string) {
  if (!isTokenShaped(token)) return null;
  return load(
    await db.attachment.findFirst({
      where: { kind: "LOGO", organization: { inspections: { some: { publicToken: token, status: "PUBLISHED" } } } },
    }),
  );
}
