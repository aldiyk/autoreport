import "server-only";
import path from "node:path";

export const storageDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || ".data/uploads");

export const configuredAppUrl = () => process.env.APP_URL?.replace(/\/+$/, "") || null;

/** Вход в демо без пароля: только если явно включён и это не production-сборка. */
export const isDemoLoginEnabled = () => process.env.NODE_ENV !== "production" && process.env.DEMO_MODE === "true";
