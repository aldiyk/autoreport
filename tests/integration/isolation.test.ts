import { beforeAll, describe, expect, it } from "vitest";
import type { Ctx } from "@/server/context";
import { db } from "@/server/db";
import { createSessionRecord, findSession } from "@/server/auth/sessions";
import { workOrderSchema } from "@/lib/validation";
import * as customers from "@/server/services/customers";
import * as vehicles from "@/server/services/vehicles";
import * as inspections from "@/server/services/inspections";
import * as files from "@/server/services/files";
import * as workorders from "@/server/services/workorders";
import * as dashboard from "@/server/services/dashboard";
import { customerInput, defect, info, makeDraft, makeOrg, photo, vehicleInput } from "../helpers";

describe("данные одной СТО недоступны другой", () => {
  let a: Ctx;
  let b: Ctx;
  let ids: { customer: string; vehicle: string; draft: string; item: string; defect: string; photo: string; recommendation: string };

  beforeAll(async () => {
    a = await makeOrg();
    b = await makeOrg();
    const { vehicle, inspection } = await makeDraft(a, "777ABC02");
    const item = (await inspections.getInspection(a, inspection.id)).items[0]!;
    const defectId = await inspections.saveDefect(a, inspection.id, null, defect());
    const attachment = await files.addDefectPhoto(a, inspection.id, defectId, await photo());
    const rec = await db.recommendation.findFirstOrThrow({ where: { defectId } });
    ids = {
      customer: vehicle.customerId, vehicle: vehicle.id, draft: inspection.id, item: item.id,
      defect: defectId, photo: attachment.id, recommendation: rec.id,
    };
  });

  it("чтение", async () => {
    await expect(customers.getCustomer(b, ids.customer)).rejects.toThrow("не найден");
    await expect(vehicles.getVehicle(b, ids.vehicle)).rejects.toThrow("не найден");
    await expect(vehicles.getVehicleCard(b, ids.vehicle)).rejects.toThrow("не найден");
    await expect(inspections.getInspection(b, ids.draft)).rejects.toThrow("не найден");
    expect(await files.readFileForStaff(b, ids.photo)).toBeNull();
    expect((await customers.listCustomers(b, {})).total).toBe(0);
    expect((await vehicles.listVehicles(b, { q: "777ABC02" })).total).toBe(0);
    expect((await inspections.listInspections(b, {})).total).toBe(0);
    expect((await workorders.listWorkOrders(b, {})).total).toBe(0);
    expect(await workorders.openRecommendations(b, ids.vehicle)).toHaveLength(0);
    const board = await dashboard.getDashboard(b);
    expect(board.counts).toEqual({ vehicles: 0, customers: 0, inspections: 0, awaiting: 0, works: 0 });
    expect(board.servicedVehicles).toHaveLength(0);
  });

  it("изменение", async () => {
    await expect(customers.updateCustomer(b, ids.customer, customerInput("Чужой"))).rejects.toThrow("не найден");
    await expect(vehicles.updateVehicle(b, ids.vehicle, vehicleInput("888ABC02"), ids.customer)).rejects.toThrow("не найден");
    await expect(vehicles.createVehicle(b, vehicleInput("888ABC02"), { customerId: ids.customer })).rejects.toThrow("Проверьте");
    await expect(inspections.createDraft(b, ids.vehicle, info())).rejects.toThrow("не найден");
    await expect(inspections.updateDraftInfo(b, ids.draft, info())).rejects.toThrow();
    await expect(inspections.setItemStatus(b, ids.draft, ids.item, "OK")).rejects.toThrow();
    await expect(inspections.saveDefect(b, ids.draft, ids.defect, defect())).rejects.toThrow();
    await expect(inspections.deleteDefect(b, ids.draft, ids.defect)).rejects.toThrow();
    await expect(inspections.publishInspection(b, ids.draft)).rejects.toThrow();
    await expect(inspections.deleteDraft(b, ids.draft)).rejects.toThrow();
    await expect(files.addDefectPhoto(b, ids.draft, ids.defect, await photo())).rejects.toThrow("не найдена");
    await expect(files.deletePhoto(b, ids.draft, ids.photo)).rejects.toThrow();
    const work = workOrderSchema.parse({
      performedAt: "2026-05-12", mileage: "1", items: [{ recommendationId: ids.recommendation, title: "Чужая работа" }],
      confirmUnapproved: "on",
    });
    await expect(workorders.createWorkOrder(b, ids.vehicle, work)).rejects.toThrow("не найден");
    expect((await customers.getCustomer(a, ids.customer)).name).toBe("Тестовый клиент");
  });

  it("чужой пункт нельзя изменить, подставив свой отчёт", async () => {
    const own = await makeDraft(b, "999ABC02");
    await expect(inspections.setItemStatus(b, own.inspection.id, ids.item, "OK")).rejects.toThrow("не найден");
    await expect(inspections.saveDefect(b, own.inspection.id, ids.defect, defect())).rejects.toThrow("не найдена");
  });

  it("база сама не даёт связать записи разных организаций", async () => {
    await expect(
      db.vehicle.create({
        data: { organizationId: b.orgId, customerId: ids.customer, make: "X", model: "Y", year: 2020, plate: "ZZZ111", mileage: 1 },
      }),
    ).rejects.toThrow();
  });

  it("сессия привязана к одной организации и истекает", async () => {
    const token = await createSessionRecord(a.orgId, a.userId);
    expect((await findSession(token))?.orgId).toBe(a.orgId);
    expect(await findSession("подделка")).toBeNull();
    await db.session.updateMany({ where: { userId: a.userId }, data: { expiresAt: new Date(0) } });
    expect(await findSession(token)).toBeNull();
    await expect(createSessionRecord(b.orgId, a.userId)).rejects.toThrow();
  });
});
