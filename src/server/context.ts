import type { Role } from "@/generated/prisma/enums";

/** Кто выполняет запрос. Берётся только из серверной сессии, никогда из данных формы. */
export type Ctx = { orgId: string; userId: string; userName: string; role: Role };
