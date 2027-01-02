import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { workOrderSchema } from "@/lib/validation";
import * as inspections from "@/server/services/inspections";
import * as files from "@/server/services/files";
import * as publicReport from "@/server/services/public-report";
import * as workorders from "@/server/services/workorders";
import * as organization from "@/server/services/organization";
import { getDashboard } from "@/server/services/dashboard";
import { getVehicle } from "@/server/services/vehicles";
import { defect, makeDraft, makeOrg, photo } from "../helpers";

const work = (recommendationId: string | null, extra: Record<string, unknown> = {}) =>
  workOrderSchema.parse({
    performedAt: "2026-05-12", mileage: "101200", comment: "",
    items: [{ recommendationId: recommendationId ?? "", title: "Замена колодок", parts: "Колодки, комплект", cost: "26000" }],
    ...extra,
  });

describe("основной сценарий", () => {
  it("диагностика → публикация → согласование → выполненная работа", async () => {
    const ctx = await makeOrg();
    const { vehicle, inspection } = await makeDraft(ctx);
    expect(inspection.number).toBe(1);

    const full = await inspections.getInspection(ctx, inspection.id);
    expect(new Set(full.items.map((i) => i.category)).size).toBe(9);
    expect(full.items.every((i) => i.status === "NOT_CHECKED")).toBe(true);

    await expect(inspections.publishInspection(ctx, inspection.id)).rejects.toThrow("Отчёт пустой");

    const pads = full.items.find((i) => i.key === "brakes.pads_front")!;
    await inspections.setItemStatus(ctx, inspection.id, pads.id, "REPAIR");
    await inspections.markRemainingOk(ctx, inspection.id, "BRAKES");
    const brakes = (await inspections.getInspection(ctx, inspection.id)).items.filter((i) => i.category === "BRAKES");
    expect(brakes.find((i) => i.id === pads.id)!.status).toBe("REPAIR");
    expect(brakes.filter((i) => i.status === "OK")).toHaveLength(brakes.length - 1);

    const defectId = await inspections.saveDefect(ctx, inspection.id, null, defect());
    await files.addDefectPhoto(ctx, inspection.id, defectId, await photo());

    const token = await inspections.publishInspection(ctx, inspection.id);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect((await getVehicle(ctx, vehicle.id)).mileage).toBe(101000);

    const report = (await publicReport.getPublicReport(token))!;
    expect(report.verdict.level).toBe("repair");
    expect(report.defects).toHaveLength(1);
    expect(report.defects[0]!.photos[0]!.url).toContain(`/r/${token}/photos/`);
    expect(await files.readPublicPhoto(token, report.defects[0]!.photos[0]!.id)).not.toBeNull();
    const recId = report.defects[0]!.recommendation.id;

    await expect(inspections.saveDefect(ctx, inspection.id, defectId, defect("Подмена"))).rejects.toThrow("уже опубликован");

    await publicReport.submitDecision(token, recId, "POSTPONED", "test");
    await publicReport.submitDecision(token, recId, "APPROVED", "test");
    await publicReport.submitDecision(token, recId, "APPROVED", "test");
    const rec = await db.recommendation.findUniqueOrThrow({ where: { id: recId }, include: { approvals: true, workItem: true } });
    expect(rec.decision).toBe("APPROVED");
    expect(rec.decidedAt).toBeInstanceOf(Date);
    expect(rec.approvals).toHaveLength(2);
    expect(rec.approvals[0]!.costSnapshot).toBe(25000);
    // Согласие не означает выполнение
    expect(rec.workItem).toBeNull();
    expect(await workorders.openRecommendations(ctx, vehicle.id)).toHaveLength(1);

    await expect(inspections.unpublishInspection(ctx, inspection.id)).rejects.toThrow("уже принял решение");

    await workorders.createWorkOrder(ctx, vehicle.id, work(recId));
    expect(await workorders.openRecommendations(ctx, vehicle.id)).toHaveLength(0);
    expect((await getVehicle(ctx, vehicle.id)).mileage).toBe(101200);
    await expect(publicReport.submitDecision(token, recId, "DECLINED", null)).rejects.toThrow("уже выполнена");
    await expect(workorders.createWorkOrder(ctx, vehicle.id, work(recId))).rejects.toThrow("уже отмечена");
    expect((await publicReport.getPublicReport(token))!.defects[0]!.recommendation.performedAt).toBeInstanceOf(Date);

    // Счётчики дашборда: свои работы видны, чужие — нет
    const board = await getDashboard(ctx);
    expect(board.counts.works).toBe(1);
    expect(board.servicedVehicles.map((v) => v.id)).toEqual([vehicle.id]);
    const other = await getDashboard(await makeOrg());
    expect(other.counts.works).toBe(0);
    expect(other.servicedVehicles).toHaveLength(0);
  });

  it("после подтверждённой работы система исправна, а запись осмотра не меняется", async () => {
    const run = async (restored: string) => {
      const ctx = await makeOrg();
      const { vehicle, inspection } = await makeDraft(ctx, "444DDD02");
      const pads = (await inspections.getInspection(ctx, inspection.id)).items.find((i) => i.key === "brakes.pads_front")!;
      await inspections.setItemStatus(ctx, inspection.id, pads.id, "REPAIR");
      await inspections.saveDefect(ctx, inspection.id, null, defect());
      const token = await inspections.publishInspection(ctx, inspection.id);
      const [rec] = await workorders.openRecommendations(ctx, vehicle.id);
      await workorders.createWorkOrder(ctx, vehicle.id, workOrderSchema.parse({
        performedAt: "2026-05-12", mileage: "101200", confirmUnapproved: "on",
        items: [{ recommendationId: rec!.id, title: "Замена колодок", restoredSystem: restored }],
      }));
      const report = (await publicReport.getPublicReport(token))!;
      const saved = await db.inspectionItem.findUniqueOrThrow({ where: { id: pads.id } });
      expect(saved.status).toBe("REPAIR");
      return { report, brakes: report.systems.find((s) => s.category === "BRAKES")! };
    };

    const done = await run("on");
    expect(done.brakes).toMatchObject({ status: "OK", fixed: true, fixedAt: new Date("2026-05-12T00:00:00Z") });
    expect(done.report.verdict).toEqual({ level: "ok", title: "Неисправности устранены" });
    expect(done.report.foundVerdict).toBe("Требуется ремонт");
    expect(done.report.defects[0]!.fixed).toBe(true);

    const notRestored = await run("");
    expect(notRestored.brakes).toMatchObject({ status: "REPAIR", fixed: false });
    expect(notRestored.report.verdict.level).toBe("repair");
    expect(notRestored.report.foundVerdict).toBeNull();
  });

  it("работу без согласия клиента можно отметить только с подтверждением, решение при этом не меняется", async () => {
    const ctx = await makeOrg();
    const { vehicle, inspection } = await makeDraft(ctx, "222BBB02");
    await inspections.saveDefect(ctx, inspection.id, null, defect());
    await inspections.publishInspection(ctx, inspection.id);
    const [rec] = await workorders.openRecommendations(ctx, vehicle.id);
    await expect(workorders.createWorkOrder(ctx, vehicle.id, work(rec!.id))).rejects.toThrow("без согласия");
    await workorders.createWorkOrder(ctx, vehicle.id, work(rec!.id, { confirmUnapproved: "on" }));
    expect((await db.recommendation.findUniqueOrThrow({ where: { id: rec!.id } })).decision).toBeNull();
  });

  it("черновик и заменённая ссылка клиенту недоступны", async () => {
    const ctx = await makeOrg();
    const { inspection } = await makeDraft(ctx, "333CCC02");
    const defectId = await inspections.saveDefect(ctx, inspection.id, null, defect());
    await files.addDefectPhoto(ctx, inspection.id, defectId, await photo());
    const token = await inspections.publishInspection(ctx, inspection.id);
    const photoId = (await publicReport.getPublicReport(token))!.defects[0]!.photos[0]!.id;

    await inspections.unpublishInspection(ctx, inspection.id);
    expect(await publicReport.getPublicReport(token)).toBeNull();
    expect(await files.readPublicPhoto(token, photoId)).toBeNull();
    expect(await inspections.publishInspection(ctx, inspection.id)).toBe(token);

    await inspections.regenerateLink(ctx, inspection.id);
    expect(await publicReport.getPublicReport(token)).toBeNull();
    expect(await files.readPublicPhoto(token, photoId)).toBeNull();
    expect(await publicReport.getPublicReport("../../etc")).toBeNull();
  });

  it("скрытые настройками данные не попадают в клиентский отчёт", async () => {
    const ctx = await makeOrg();
    const { inspection } = await makeDraft(ctx, "444DDD02");
    const item = (await inspections.getInspection(ctx, inspection.id)).items[0]!;
    await inspections.setItemStatus(ctx, inspection.id, item.id, "OK");
    await inspections.saveDefect(ctx, inspection.id, null, defect());
    const token = await inspections.publishInspection(ctx, inspection.id);
    await db.organization.update({
      where: { id: ctx.orgId },
      data: { showPrices: false, showMasterName: false, showCheckedItems: false },
    });
    const report = (await publicReport.getPublicReport(token))!;
    expect(report.defects[0]!.recommendation.cost).toBeNull();
    expect(report.inspection.masterName).toBeNull();
    expect(report.systems.flatMap((s) => s.items)).toHaveLength(0);
  });

  it("настройки меняет только владелец", async () => {
    const master = await makeOrg("MASTER");
    await expect(organization.removeLogo(master)).rejects.toThrow("только владелец");
  });
});
