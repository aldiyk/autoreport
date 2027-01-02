import "server-only";
import type { Ctx } from "../context";
import { db } from "../db";
import { awaitingDecision, listInclude } from "./inspections";
import { vehicleCardInclude } from "./vehicles";

export async function getDashboard(ctx: Ctx) {
  const organizationId = ctx.orgId;
  const [vehicles, customers, inspections, awaiting, reports, latestVehicles, activity, recommendations, works, servicedVehicles] = await Promise.all([
    db.vehicle.count({ where: { organizationId } }),
    db.customer.count({ where: { organizationId } }),
    db.inspection.count({ where: { organizationId } }),
    db.inspection.count({ where: { organizationId, ...awaitingDecision } }),
    db.inspection.findMany({
      where: { organizationId, status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 5,
      include: listInclude,
    }),
    db.vehicle.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { customer: { select: { name: true } } },
    }),
    db.auditLog.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.recommendation.findMany({
      where: { organizationId, inspection: { status: "PUBLISHED" } },
      select: { decision: true, estimatedCost: true, workItem: { select: { id: true } } },
    }),
    db.workOrderItem.count({ where: { organizationId } }),
    db.vehicle.findMany({
      where: { organizationId, lastVisitAt: { not: null } },
      orderBy: [{ lastVisitAt: "desc" }, { createdAt: "desc" }],
      take: 4,
      include: vehicleCardInclude,
    }),
  ]);

  const bucket = () => ({ count: 0, sum: 0 });
  const decisions = { pending: bucket(), approved: bucket(), done: bucket(), postponed: bucket(), declined: bucket() };
  for (const r of recommendations) {
    const key = r.workItem ? "done" : r.decision === "APPROVED" ? "approved" : r.decision === "POSTPONED" ? "postponed" : r.decision === "DECLINED" ? "declined" : "pending";
    decisions[key].count += 1;
    decisions[key].sum += r.estimatedCost ?? 0;
  }
  return { counts: { vehicles, customers, inspections, awaiting, works }, reports, latestVehicles, servicedVehicles, activity, decisions };
}
