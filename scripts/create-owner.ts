/**
 * Первый вход в production: создаёт автосервис и владельца, добавляет сотрудников.
 *
 *   npm run create-owner -- --org "Название СТО" --email owner@example.kz --name "Имя Фамилия"
 *   npm run create-owner -- --org-id <ID> --email master@example.kz --name "Имя" --role master
 *   npm run create-owner -- --email owner@example.kz --reset-password
 *
 * Пароль генерируется и показывается один раз: так он не остаётся в истории команд.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { hashPassword } from "@/server/auth/password";

const { values } = parseArgs({
  options: {
    org: { type: "string" },
    "org-id": { type: "string" },
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "owner" },
    "reset-password": { type: "boolean", default: false },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main(db: PrismaClient) {
  const email = values.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Укажите --email");
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await hashPassword(password);
  const existing = await db.user.findUnique({ where: { email }, include: { memberships: true } });

  if (values["reset-password"]) {
    if (!existing) fail("Пользователя с такой почтой нет");
    await db.$transaction([
      db.user.update({ where: { id: existing.id }, data: { passwordHash } }),
      db.session.deleteMany({ where: { userId: existing.id } }),
    ]);
    console.log(`Новый пароль для ${email}: ${password}`);
    return;
  }

  if (existing) fail("Пользователь с такой почтой уже есть. Чтобы сменить пароль, добавьте --reset-password");
  const name = values.name?.trim();
  if (!name) fail("Укажите --name");
  const role = values.role === "master" ? "MASTER" : values.role === "owner" ? "OWNER" : fail("--role: owner или master");
  const user = { create: { email, name, passwordHash } };

  let organizationId = values["org-id"];
  if (organizationId) {
    if (!(await db.organization.findUnique({ where: { id: organizationId } }))) fail("Автосервис с таким --org-id не найден");
    await db.membership.create({ data: { role, organization: { connect: { id: organizationId } }, user } });
  } else {
    const title = values.org?.trim();
    if (!title) fail("Укажите --org (новый автосервис) или --org-id (добавить сотрудника)");
    if (role !== "OWNER") fail("Новый автосервис начинается с владельца");
    const org = await db.organization.create({ data: { name: title, memberships: { create: { role, user } } } });
    organizationId = org.id;
  }
  console.log(`Готово.\n  ID автосервиса: ${organizationId}\n  Почта: ${email}\n  Пароль: ${password}\nСохраните пароль: повторно он не показывается.`);
}

if (!process.env.DATABASE_URL) fail("Не задан DATABASE_URL");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
main(db)
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
