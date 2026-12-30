import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx --conditions=react-server prisma/seed.ts" },
  // `prisma generate` не подключается к базе, поэтому при сборке переменная может отсутствовать.
  datasource: { url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/autoreport" },
});
