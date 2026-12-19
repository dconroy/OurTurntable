import { changeMatchSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { changeMatch } from "@/server/services/library";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(changeMatchSchema, await readJson(request));
    return changeMatch(auth, id, body.expectedVersion, body.confirmedReleaseId);
  });
}
