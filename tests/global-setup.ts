import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

/** Пересоздаёт тестовую базу из тех же SQL-миграций, что идут в production. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://autoreport:autoreport@localhost:5432/autoreport_test";
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("Тесты очищают базу: имя должно заканчиваться на _test");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  const dir = path.resolve("prisma/migrations");
  const folders = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const folder of folders) {
    const sql = await readFile(path.join(dir, folder, "migration.sql"), "utf8");
    await client.query(sql.replace(/CREATE SCHEMA IF NOT EXISTS "public";/, ""));
  }
  await client.end();
  await rm(path.resolve(".data/test-uploads"), { recursive: true, force: true });
}
