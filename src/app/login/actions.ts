"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginSchema } from "@/lib/validation";
import { formObject, parseInput, runAction, type FormState } from "@/server/action";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { startSession } from "@/server/auth/session";
import { db } from "@/server/db";
import { isDemoLoginEnabled } from "@/server/env";
import { AppError } from "@/server/errors";
import { rateLimit } from "@/server/ratelimit";

const WINDOW = 15 * 60 * 1000;
// Сравниваем с пустышкой, чтобы время ответа не выдавало, есть ли такой пользователь
const dummyHash = hashPassword("dummy-password-for-timing");

export async function login(_: FormState, data: FormData): Promise<FormState> {
  return runAction(async () => {
    const { email, password } = parseInput(loginSchema, formObject(data));
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!rateLimit(`login:email:${email}`, 10, WINDOW) || !rateLimit(`login:ip:${ip}`, 30, WINDOW))
      throw new AppError("Слишком много попыток. Подождите 15 минут.");
    const user = await db.user.findUnique({
      where: { email },
      include: { memberships: { orderBy: { createdAt: "asc" }, take: 1, include: { organization: { select: { isDemo: true } } } } },
    });
    const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
    const membership = user?.memberships[0];
    // Пароль демо-учёток общеизвестен: без DEMO_MODE в них не войти, даже если демо-данные остались в базе
    const blockedDemo = membership?.organization.isDemo && process.env.DEMO_MODE !== "true";
    if (!user || !valid || !membership || blockedDemo) throw new AppError("Неверная почта или пароль");
    await startSession(membership.organizationId, user.id);
    redirect("/dashboard");
  });
}

/** Вход без пароля только в демо-организацию и только вне production. */
export async function demoLogin(): Promise<FormState> {
  return runAction(async () => {
    if (!isDemoLoginEnabled()) throw new AppError("Демо-вход отключён");
    const owner = await db.membership.findFirst({
      where: { role: "OWNER", organization: { isDemo: true } },
      orderBy: { createdAt: "asc" },
    });
    if (!owner) throw new AppError("Демо-данных нет. Выполните npm run db:seed.");
    await startSession(owner.organizationId, owner.userId);
    redirect("/dashboard");
  });
}
