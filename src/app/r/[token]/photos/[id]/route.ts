import { fileResponse } from "@/server/file-response";
import { readPublicPhoto } from "@/server/services/files";

export async function GET(_: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  return fileResponse(await readPublicPhoto(token, id));
}
