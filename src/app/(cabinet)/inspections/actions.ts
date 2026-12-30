"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CATEGORY_ORDER } from "@/lib/checklist";
import { defectSchema, inspectionInfoSchema } from "@/lib/validation";
import { formObject, parseInput, runAction, type FormState } from "@/server/action";
import { requireSession } from "@/server/auth/session";
import { assertId } from "@/server/ids";
import { deletePhoto } from "@/server/services/files";
import * as service from "@/server/services/inspections";

export async function createInspection(vehicleId: string, _: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    const info = parseInput(inspectionInfoSchema, formObject(data));
    const inspection = await service.createDraft(session, assertId(vehicleId), info);
    redirect(`/inspections/${inspection.id}/edit?step=checks`);
  });
}

export async function updateInfo(id: string, _: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.updateDraftInfo(session, assertId(id), parseInput(inspectionInfoSchema, formObject(data)));
    redirect(`/inspections/${id}/edit?step=checks`);
  });
}

const statusSchema = z.enum(["OK", "ATTENTION", "REPAIR", "NOT_CHECKED"]);
const categorySchema = z.enum(CATEGORY_ORDER as [string, ...string[]]);

export async function setItemStatus(inspectionId: string, itemId: string, status: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.setItemStatus(session, assertId(inspectionId), assertId(itemId), statusSchema.parse(status));
  });
}

export async function markRemainingOk(inspectionId: string, category: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.markRemainingOk(session, assertId(inspectionId), categorySchema.parse(category) as (typeof CATEGORY_ORDER)[number]);
  });
}

export async function saveDefect(inspectionId: string, defectId: string | null, data: FormData): Promise<FormState & { id?: string }> {
  const session = await requireSession();
  let id: string | undefined;
  const state = await runAction(async () => {
    const input = parseInput(defectSchema, formObject(data));
    id = await service.saveDefect(session, assertId(inspectionId), defectId === null ? null : assertId(defectId), input);
  });
  return { ...state, id };
}

export async function deleteDefect(inspectionId: string, defectId: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.deleteDefect(session, assertId(inspectionId), assertId(defectId));
    revalidatePath(`/inspections/${inspectionId}/edit`);
    return { success: "Неисправность удалена" };
  });
}

export async function removePhoto(inspectionId: string, photoId: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await deletePhoto(session, assertId(inspectionId), assertId(photoId));
    revalidatePath(`/inspections/${inspectionId}/edit`);
  });
}

export async function publish(id: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.publishInspection(session, assertId(id));
    redirect(`/inspections/${id}?published=1`);
  });
}

export async function unpublish(id: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.unpublishInspection(session, assertId(id));
    redirect(`/inspections/${id}/edit?step=preview`);
  });
}

export async function regenerateLink(id: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.regenerateLink(session, assertId(id));
    revalidatePath(`/inspections/${id}`);
    return { success: "Создана новая ссылка, старая больше не открывается" };
  });
}

export async function deleteDraft(id: string): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await service.deleteDraft(session, assertId(id));
    redirect("/inspections?flash=deleted");
  });
}
