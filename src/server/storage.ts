import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { storageDir } from "./env";

/**
 * Файлы лежат на диске вашего сервера (для production — в Казахстане).
 * Чтобы перейти на S3-совместимое хранилище, достаточно заменить три функции ниже.
 */
const KEY = /^[a-z0-9]+\/[0-9a-f-]{36}\.(jpg|png)$/;

function resolve(key: string) {
  if (!KEY.test(key)) throw new Error("Invalid storage key");
  return path.join(storageDir(), key);
}

export const newStorageKey = (orgId: string, ext: "jpg" | "png") => `${orgId}/${randomUUID()}.${ext}`;

export const storage = {
  async put(key: string, data: Buffer) {
    const file = resolve(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data, { flag: "wx" });
  },
  get: (key: string) => readFile(resolve(key)),
  delete: (key: string) => rm(resolve(key), { force: true }),
};
