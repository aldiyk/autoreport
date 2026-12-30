"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { runAction, type FormState } from "@/server/action";
import { AppError } from "@/server/errors";
import { assertId } from "@/server/ids";
import { rateLimit } from "@/server/ratelimit";
import { markViewed, submitDecision } from "@/server/services/public-report";
import { isTokenShaped, sha256 } from "@/server/tokens";

// Действия клиента без входа в систему: право даёт только токен из ссылки.

const decisionSchema = z.enum(["APPROVED", "DECLINED", "POSTPONED"]);

export async function decide(token: string, recommendationId: string, decision: string): Promise<FormState> {
  return runAction(async () => {
    if (!isTokenShaped(token)) throw new AppError("Отчёт не найден");
    if (!rateLimit(`decide:${sha256(token)}`, 40, 60_000)) throw new AppError("Слишком часто. Подождите минуту.");
    const parsed = decisionSchema.safeParse(decision);
    if (!parsed.success) throw new AppError("Выберите один из вариантов");
    await submitDecision(token, assertId(recommendationId), parsed.data, (await headers()).get("user-agent"));
    revalidatePath(`/r/${token}`);
  });
}

export async function viewed(token: string) {
  if (isTokenShaped(token) && rateLimit(`view:${sha256(token)}`, 20, 60_000)) await markViewed(token);
}
