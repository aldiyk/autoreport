import { createHash, randomBytes } from "node:crypto";

/** 256 случайных бит. Подобрать или угадать такую ссылку перебором невозможно. */
export const createToken = () => randomBytes(32).toString("base64url");
export const isTokenShaped = (value: string) => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
