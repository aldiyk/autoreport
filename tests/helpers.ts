import sharp from "sharp";
import type { Ctx } from "@/server/context";
import { db } from "@/server/db";
import { customerSchema, defectSchema, inspectionInfoSchema, vehicleSchema } from "@/lib/validation";
import { createVehicle } from "@/server/services/vehicles";
import { createDraft } from "@/server/services/inspections";

let counter = 0;

export async function makeOrg(role: Ctx["role"] = "OWNER"): Promise<Ctx> {
  counter += 1;
  const stamp = `${Date.now()}-${counter}`;
  const org = await db.organization.create({ data: { name: `СТО ${stamp}` } });
  const user = await db.user.create({ data: { email: `u${stamp}@test.local`, name: "Тестовый мастер", passwordHash: "x" } });
  await db.membership.create({ data: { organizationId: org.id, userId: user.id, role } });
  return { orgId: org.id, userId: user.id, userName: user.name, role };
}

export const customerInput = (name = "Тестовый клиент") => customerSchema.parse({ name, phone: "+7 700 000 00 01" });

export const vehicleInput = (plate: string) =>
  vehicleSchema.parse({ make: "Toyota", model: "Camry", year: "2019", plate, vin: "", mileage: "100 000" });

export const info = () => inspectionInfoSchema.parse({ date: "2026-05-10", mileage: "101000", masterName: "Сергей", comment: "" });

export const defect = (title = "Износ колодок", cost = "25000") =>
  defectSchema.parse({
    category: "BRAKES", title, description: "Остаток 2 мм", severity: "HIGH",
    recommendation: "Заменить колодки", estimatedCost: cost,
  });

export async function makeDraft(ctx: Ctx, plate = "111AAA02") {
  const vehicle = await createVehicle(ctx, vehicleInput(plate), { newCustomer: customerInput() });
  const inspection = await createDraft(ctx, vehicle.id, info());
  return { vehicle, inspection };
}

export const photo = () => sharp({ create: { width: 64, height: 48, channels: 3, background: "#888888" } }).png().toBuffer();
