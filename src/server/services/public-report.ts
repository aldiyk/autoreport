import "server-only";
import type { Decision } from "@/generated/prisma/enums";
import { DECISION_LABELS } from "@/lib/labels";
import { formatPlate } from "@/lib/format";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { isTokenShaped } from "../tokens";
import { audit } from "./audit";
import { fullInclude } from "./inspections";
import { buildReport } from "./report-builder";

// Единственное место, где данные читаются без сессии: доступ даёт только случайный токен.

export async function getPublicReport(token: string) {
  if (!isTokenShaped(token)) return null;
  const inspection = await db.inspection.findFirst({
    where: { publicToken: token, status: "PUBLISHED" },
    include: {
      ...fullInclude,
      organization: { include: { attachments: { where: { kind: "LOGO" }, select: { id: true } } } },
    },
  });
  if (!inspection) return null;
  const { organization } = inspection;
  return buildReport(inspection, organization, {
    photo: (id) => `/r/${token}/photos/${id}`,
    logo: organization.attachments[0] ? `/r/${token}/logo?v=${organization.attachments[0].id}` : null,
  });
}

export async function submitDecision(token: string, recommendationId: string, decision: Decision, userAgent: string | null) {
  if (!isTokenShaped(token)) throw new NotFoundError("Отчёт не найден");
  await db.$transaction(async (tx) => {
    // Та же блокировка, что и в кабинете: отчёт не изменится, пока записываем решение
    const { count } = await tx.inspection.updateMany({
      where: { publicToken: token, status: "PUBLISHED" },
      data: { updatedAt: new Date() },
    });
    if (!count) throw new NotFoundError("Отчёт больше недоступен. Свяжитесь с автосервисом.");
    const rec = await tx.recommendation.findFirst({
      where: { id: recommendationId, inspection: { publicToken: token } },
      include: { workItem: { select: { id: true } }, defect: { select: { title: true } }, inspection: { include: { vehicle: true } } },
    });
    if (!rec) throw new NotFoundError("Рекомендация не найдена");
    if (rec.workItem) throw new AppError("Эта работа уже выполнена — изменить решение нельзя");
    if (rec.decision === decision) return;
    const at = new Date();
    await tx.recommendation.update({ where: { id: rec.id }, data: { decision, decidedAt: at } });
    await tx.approval.create({
      data: {
        organizationId: rec.organizationId, recommendationId: rec.id, decision, createdAt: at,
        textSnapshot: `${rec.defect.title}. ${rec.text}`, costSnapshot: rec.estimatedCost,
        userAgent: userAgent?.slice(0, 300) ?? null,
      },
    });
    const { vehicle } = rec.inspection;
    await audit(tx, rec.organizationId, {
      actorType: "CLIENT", action: "approval.recorded", entityType: "Inspection", entityId: rec.inspectionId,
      summary: `Клиент: ${DECISION_LABELS[decision].toLowerCase()} — «${rec.defect.title}», ${formatPlate(vehicle.plate)}`,
    });
  });
}

export async function markViewed(token: string) {
  if (!isTokenShaped(token)) return;
  await db.inspection.updateMany({ where: { publicToken: token, status: "PUBLISHED", viewedAt: null }, data: { viewedAt: new Date() } });
}
