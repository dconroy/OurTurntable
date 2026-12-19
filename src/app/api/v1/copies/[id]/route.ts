import { editCopySchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { editCopy } from "@/server/services/library";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(editCopySchema, await readJson(request));
    return editCopy(auth, id, body);
  });
}
