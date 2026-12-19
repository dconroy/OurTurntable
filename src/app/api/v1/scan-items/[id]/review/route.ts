import { reviewScanSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { reviewScan } from "@/server/services/scans";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(reviewScanSchema, await readJson(request));
    return reviewScan(auth, id, body);
  });
}
