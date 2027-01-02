import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { ToastProvider } from "@/components/ui/toast";
import { getSession } from "@/server/auth/session";
import { isDemoLoginEnabled } from "@/server/env";
import { demoLogin, login } from "./actions";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  const demo = isDemoLoginEnabled();
  return (
    <ToastProvider>
      <main className="grid min-h-dvh place-items-center px-4 py-10">
        <div className="animate-rise w-full max-w-[380px]">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <LogoMark className="size-14 drop-shadow-lg" />
            <div>
              <div className="text-[24px] leading-tight font-semibold tracking-[-0.025em]">AutoReport</div>
              <div className="text-[13px] text-muted">Цифровые отчёты для автосервиса</div>
            </div>
          </div>
          <div className="glass rounded-2xl p-5 shadow-float sm:p-7">
            <h1 className="mb-4 text-[18px] font-semibold">Вход в кабинет СТО</h1>
            {demo && (
              <>
                <ActionForm action={demoLogin}>
                  <SubmitButton size="lg" className="w-full">Открыть демо-кабинет</SubmitButton>
                </ActionForm>
                <p className="mt-2 text-[12px] text-faint">Тестовые данные, без пароля. Доступно только в режиме разработки.</p>
                <div className="my-5 border-t border-line" />
              </>
            )}
            <ActionForm action={login} className="grid gap-3.5">
              <TextField name="email" label="Почта" type="email" autoComplete="username" required />
              <TextField name="password" label="Пароль" type="password" autoComplete="current-password" required />
              <SubmitButton variant={demo ? "secondary" : "primary"} size="lg" className="w-full">Войти</SubmitButton>
            </ActionForm>
          </div>
          <p className="mt-4 text-center text-[13px] text-muted">Клиентам вход не нужен: отчёт открывается по ссылке из сообщения.</p>
        </div>
      </main>
    </ToastProvider>
  );
}
