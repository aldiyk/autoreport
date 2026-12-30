import "server-only";
import { headers } from "next/headers";
import { configuredAppUrl } from "./env";

/** Адрес клиентской ссылки. В production задайте APP_URL. */
export async function publicReportUrl(token: string) {
  let base = configuredAppUrl();
  if (!base) {
    const h = await headers();
    base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  }
  return `${base}/r/${token}`;
}
