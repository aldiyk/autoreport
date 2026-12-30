import "server-only";
import { db } from "../db";
import type { Ctx } from "../context";
import { createToken, isTokenShaped, sha256 } from "../tokens";

export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export async function createSessionRecord(organizationId: string, userId: string) {
  const token = createToken();
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({
    data: { id: sha256(token), organizationId, userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  return token;
}

export async function deleteSessionRecord(token: string) {
  await db.session.deleteMany({ where: { id: sha256(token) } });
}

export type SessionInfo = Ctx & { orgName: string };

export async function findSession(token: string): Promise<SessionInfo | null> {
  if (!isTokenShaped(token)) return null;
  const session = await db.session.findUnique({
    where: { id: sha256(token) },
    include: { membership: { include: { user: true, organization: true } } },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  const { membership } = session;
  return {
    orgId: membership.organizationId,
    userId: membership.userId,
    userName: membership.user.name,
    role: membership.role,
    orgName: membership.organization.name,
  };
}
