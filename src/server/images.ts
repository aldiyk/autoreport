import sharp from "sharp";
import { AppError } from "./errors";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_LOGO_BYTES = 3 * 1024 * 1024;

/**
 * Проверяет, что прислали действительно картинку, и пересохраняет её.
 * Пересохранение убирает метаданные (в том числе геопозицию) и всё, что спрятано в файле.
 */
export async function processImage(input: Buffer, options: { maxSide: number; format: "jpg" | "png" }) {
  if (input.length === 0) throw new AppError("Файл пустой");
  if (input.length > MAX_UPLOAD_BYTES) throw new AppError("Файл больше 10 МБ");
  const bad = new AppError("Это не изображение. Подойдут JPG, PNG и WebP");
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" });
    const meta = await image.metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) throw bad;
    const resized = image.rotate().resize({ width: options.maxSide, height: options.maxSide, fit: "inside", withoutEnlargement: true });
    const output = options.format === "jpg" ? resized.flatten({ background: "#ffffff" }).jpeg({ quality: 82 }) : resized.png();
    const { data, info } = await output.toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, mimeType: options.format === "jpg" ? "image/jpeg" : "image/png", ext: options.format };
  } catch {
    throw bad;
  }
}
