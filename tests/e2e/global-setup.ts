import { execFileSync } from "node:child_process";

/** Свежие демо-данные перед прогоном. Используйте отдельную тестовую базу. */
export default function setup() {
  execFileSync("npm", ["run", "db:seed"], { stdio: "inherit", env: { ...process.env, DEMO_MODE: "true" }, shell: process.platform === "win32" });
}
