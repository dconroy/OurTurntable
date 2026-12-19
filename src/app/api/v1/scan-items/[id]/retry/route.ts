import { versionedSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { retryScan } from "@/server/services/scans";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(versionedSchema, await readJson(request));
    return retryScan(auth, id, body.expectedVersion);
  });
}
