import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSessionRecord, deleteSessionRecord, findSession, SESSION_TTL_MS } from "./sessions";

const COOKIE = "ar_session";

export async function startSession(organizationId: string, userId: string) {
  const token = await createSessionRecord(organizationId, userId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await deleteSessionRecord(token);
  store.delete(COOKIE);
}

export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSession(token) : null;
});

/** Обязательная проверка в каждой странице, действии и обработчике кабинета. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
