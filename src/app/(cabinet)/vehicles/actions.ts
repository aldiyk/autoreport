"use server";
import { redirect } from "next/navigation";
import { customerSchema, vehicleSchema, workOrderSchema, fieldErrors } from "@/lib/validation";
import { formObject, parseInput, runAction, type FormState } from "@/server/action";
import { requireSession } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { assertId } from "@/server/ids";
import { createVehicle, updateVehicle } from "@/server/services/vehicles";
import { createWorkOrder } from "@/server/services/workorders";

export async function saveVehicle(id: string | null, next: "inspection" | null, _: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    const raw = formObject(data);
    const isNewOwner = !id && raw.ownerMode === "new";
    // Ошибки автомобиля и нового владельца показываем за один раз
    const vehicle = vehicleSchema.safeParse(raw);
    const owner = isNewOwner ? customerSchema.safeParse({ name: raw.ownerName, phone: raw.ownerPhone }) : null;
    const fields: Record<string, string> = vehicle.success ? {} : fieldErrors(vehicle.error);
    if (owner && !owner.success) {
      const own = fieldErrors(owner.error);
      if (own.name) fields.ownerName = own.name;
      if (own.phone) fields.ownerPhone = own.phone;
    }
    const customerId = String(raw.customerId ?? "");
    if (!isNewOwner && !customerId) fields.customerId = "Выберите владельца";
    if (!vehicle.success || Object.keys(fields).length) throw new AppError("Проверьте поля формы", fields);

    if (id !== null) {
      await updateVehicle(session, assertId(id), vehicle.data, customerId);
      redirect(`/vehicles/${id}?flash=saved`);
    }
    const created = await createVehicle(session, vehicle.data, owner?.success ? { newCustomer: owner.data } : { customerId });
    redirect(next === "inspection" ? `/inspections/new?vehicle=${created.id}` : `/vehicles/${created.id}?flash=vehicle`);
  });
}

export async function completeWork(vehicleId: string, _: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    const rows = data.getAll("row").map(String);
    const value = (name: string) => String(data.get(name) ?? "");
    let input;
    try {
      input = parseInput(workOrderSchema, {
        ...formObject(data),
        items: rows.map((r) => ({ recommendationId: value(`rec:${r}`), title: value(`title:${r}`), parts: value(`parts:${r}`), cost: value(`cost:${r}`), restoredSystem: value(`ok:${r}`) })),
      });
    } catch (error) {
      if (!(error instanceof AppError) || !error.fields) throw error;
      // items.0.title → title:<строка формы>
      const fields = Object.fromEntries(
        Object.entries(error.fields).map(([key, message]) => {
          const m = /^items\.(\d+)\.(\w+)$/.exec(key);
          return [m ? `${m[2]}:${rows[Number(m[1])]}` : key, message];
        }),
      );
      throw new AppError(error.message, fields);
    }
    await createWorkOrder(session, assertId(vehicleId), input);
    redirect(`/vehicles/${vehicleId}?tab=done&flash=work`);
  });
}
