/**
 * npm run demo — всё для локального показа одной командой:
 * встроенный PostgreSQL, схема, демо-данные и сервер разработки.
 *
 *   --reset        заново заполнить демо-данные
 *   --lan          открыть доступ из локальной сети (проверить ссылку с телефона)
 *   --external-db  использовать DATABASE_URL из .env вместо встроенной базы
 *
 * Только для показа. Production разворачивается по docs/DEPLOYMENT.md.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
if (existsSync(".env")) process.loadEnvFile(".env");

const args = process.argv.slice(2);
const reset = args.includes("--reset");
const lan = args.includes("--lan");
const external = args.includes("--external-db");
const port = Number(process.env.PORT) || 3000;
const dbPort = Number(process.env.DEMO_DB_PORT) || 54329;

let database;

async function canConnect(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 2000 });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

/** Своя база в .data/pg: ничего не нужно ставить и настраивать. */
async function startEmbeddedDatabase() {
  const server = `postgresql://autoreport:autoreport@127.0.0.1:${dbPort}`;
  if (!(await canConnect(`${server}/postgres`))) {
    const { default: EmbeddedPostgres } = await import("embedded-postgres");
    const dataDir = path.join(root, ".data", "pg");
    const log = [];
    database = new EmbeddedPostgres({
      databaseDir: dataDir,
      port: dbPort,
      user: "autoreport",
      password: "autoreport",
      persistent: true,
      createPostgresUser: process.getuid?.() === 0,
      // ICU нужен, чтобы поиск по кириллице не зависел от регистра
      initdbFlags: ["--encoding=UTF8", "--locale=C", "--locale-provider=icu", "--icu-locale=ru-RU"],
      onLog: (message) => log.push(String(message)),
      onError: (message) => log.push(String(message)),
    });
    try {
      if (!existsSync(path.join(dataDir, "PG_VERSION"))) await database.initialise();
      await database.start();
    } catch (error) {
      console.error(log.slice(-15).join("\n"));
      throw new Error(`Не удалось запустить встроенный PostgreSQL (порт ${dbPort}). ${error?.message ?? ""}`);
    }
  }
  const client = new pg.Client({ connectionString: `${server}/postgres` });
  await client.connect();
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = 'autoreport'");
  if (!found.rowCount) await client.query("CREATE DATABASE autoreport");
  await client.end();
  return `${server}/autoreport`;
}

function run(title, script, scriptArgs, env) {
  console.log(`\n→ ${title}`);
  const result = spawnSync(process.execPath, [path.join(root, script), ...scriptArgs], { stdio: "inherit", env });
  if (result.status !== 0) throw new Error(`Шаг «${title}» завершился с ошибкой`);
}

async function hasDemoData(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return (await client.query('SELECT 1 FROM "Organization" WHERE "isDemo" LIMIT 1')).rowCount > 0;
  } finally {
    await client.end();
  }
}

function lanAddress() {
  return Object.values(networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address;
}

async function stopAndExit(code) {
  await database?.stop().catch(() => {});
  process.exit(code);
}

try {
  if (external && !process.env.DATABASE_URL) throw new Error("Для --external-db задайте DATABASE_URL в .env");
  const url = external ? process.env.DATABASE_URL : await startEmbeddedDatabase();
  const address = lan ? lanAddress() : undefined;
  const env = {
    ...process.env,
    NODE_ENV: "development",
    DEMO_MODE: "true",
    DATABASE_URL: url,
    // Демо-файлы не смешиваются с рабочими
    STORAGE_DIR: ".data/demo-uploads",
    APP_URL: address ? `http://${address}:${port}` : "",
  };

  run("Клиент базы данных", "node_modules/prisma/build/index.js", ["generate"], env);
  run("Схема базы данных", "node_modules/prisma/build/index.js", ["migrate", "deploy"], env);
  if (reset || !(await hasDemoData(url))) {
    run("Демо-данные", "node_modules/tsx/dist/cli.mjs", ["--conditions=react-server", "prisma/seed.ts"], env);
  }

  console.log(`
  AutoReport: http://localhost:${port}${address ? `\n  С телефона в той же сети: http://${address}:${port}` : ""}
  Вход: кнопка «Открыть демо-кабинет»
  или owner@demo.autoreport.local, пароль demo1234
  Остановить: Ctrl+C
`);

  const next = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "dev", "-H", lan ? "0.0.0.0" : "127.0.0.1", "-p", String(port)], { stdio: "inherit", env });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => next.kill(signal));
  next.on("exit", (code) => stopAndExit(code ?? 0));
} catch (error) {
  console.error(`\n${error.message}`);
  await stopAndExit(1);
}
