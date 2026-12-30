import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { assertId } from "@/server/ids";
import { MAX_UPLOAD_BYTES } from "@/server/images";
import { addDefectPhoto } from "@/server/services/files";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  // Запрос должен прийти со страницы этого же сайта
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || new URL(origin).host !== host) return fail("Запрос отклонён", 403);
  const session = await getSession();
  if (!session) return fail("Сессия истекла. Войдите снова.", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) return fail("Файл больше 10 МБ", 413);

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Файл не получен", 400);
    if (file.size > MAX_UPLOAD_BYTES) return fail("Файл больше 10 МБ", 413);
    const photo = await addDefectPhoto(session, assertId(form.get("inspectionId")), assertId(form.get("defectId")), Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ id: photo.id }, { status: 201 });
  } catch (error) {
    if (error instanceof AppError) return fail(error.message, 400);
    console.error(error);
    return fail("Не получилось загрузить фото", 500);
  }
}
