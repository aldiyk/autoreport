import { getSession } from "@/server/auth/session";
import { fileResponse } from "@/server/file-response";
import { readFileForStaff } from "@/server/services/files";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  return fileResponse(await readFileForStaff(session, (await params).id));
}
