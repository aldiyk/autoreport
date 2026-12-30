"use server";
import { revalidatePath } from "next/cache";
import { organizationSchema } from "@/lib/validation";
import { formObject, parseInput, runAction, type FormState } from "@/server/action";
import { requireSession } from "@/server/auth/session";
import { MAX_LOGO_BYTES } from "@/server/images";
import { AppError } from "@/server/errors";
import { removeLogo, setLogo, updateOrganization } from "@/server/services/organization";

export async function saveSettings(_: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await updateOrganization(session, parseInput(organizationSchema, formObject(data)));
    revalidatePath("/", "layout");
    return { success: "Настройки сохранены" };
  });
}

export async function uploadLogo(_: FormState, data: FormData): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    const file = data.get("logo");
    if (!(file instanceof File) || !file.size) throw new AppError("Выберите файл", { logo: "Выберите файл" });
    if (file.size > MAX_LOGO_BYTES) throw new AppError("Логотип больше 3 МБ");
    await setLogo(session, Buffer.from(await file.arrayBuffer()));
    revalidatePath("/settings");
    return { success: "Логотип обновлён" };
  });
}

export async function deleteLogo(): Promise<FormState> {
  const session = await requireSession();
  return runAction(async () => {
    await removeLogo(session);
    revalidatePath("/settings");
    return { success: "Логотип удалён" };
  });
}
