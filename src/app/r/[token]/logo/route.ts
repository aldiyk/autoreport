import { fileResponse } from "@/server/file-response";
import { readPublicLogo } from "@/server/services/files";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  return fileResponse(await readPublicLogo((await params).token));
}
