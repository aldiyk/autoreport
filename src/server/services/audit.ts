import type { ActorType } from "@/generated/prisma/enums";
import type { Tx } from "../db";

export async function audit(
  tx: Tx,
  organizationId: string,
  entry: { actorType?: ActorType; userId?: string | null; action: string; entityType: string; entityId: string; summary: string },
) {
  await tx.auditLog.create({ data: { organizationId, actorType: entry.actorType ?? "USER", ...entry } });
}
