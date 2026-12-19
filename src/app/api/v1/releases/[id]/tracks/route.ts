import { replaceTracksSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { replaceTracks } from "@/server/services/library";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(replaceTracksSchema, await readJson(request));
    return replaceTracks(auth, id, body.expectedVersion, body.tracks);
  });
}
