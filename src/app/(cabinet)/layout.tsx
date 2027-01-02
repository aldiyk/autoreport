import { Suspense } from "react";
import { FlashToast } from "@/components/flash";
import { MobileNav, Sidebar, TopBar } from "@/components/nav";
import { ToastProvider } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/lib/labels";
import { requireSession } from "@/server/auth/session";
import { logout } from "./actions";

export default async function CabinetLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const nav = { shop: session.orgName, user: session.userName, role: ROLE_LABELS[session.role], logout };
  return (
    <ToastProvider>
      <div className="md:flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <MobileNav {...nav} />
          <TopBar {...nav} />
          <main className="mx-auto w-full max-w-[1228px] px-4 py-5 pb-28 sm:px-6 md:pb-12 lg:px-8 lg:py-6">{children}</main>
        </div>
      </div>
      <Suspense>
        <FlashToast />
      </Suspense>
    </ToastProvider>
  );
}
