import { addCopySchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { after } from "next/server";
import { addCopy, fillMissingCover } from "@/server/services/library";

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(
    request,
    async (auth) => {
      const body = parseOrThrow(addCopySchema, await readJson(request));
      const result = await addCopy(auth, hid, body);
      const albumId = result.albumId;
      if (!body.releaseGroupId && !result.idempotent && typeof albumId === "string") {
        after(async () => {
          try {
            await fillMissingCover(auth, hid, albumId);
          } catch {
            // Artwork is optional. A provider failure must not undo a saved copy.
            console.warn("Album cover lookup unavailable");
          }
        });
      }
      return result;
    },
    { status: 201 },
  );
}
