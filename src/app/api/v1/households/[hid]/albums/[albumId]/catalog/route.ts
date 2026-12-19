import { attachCatalogSchema } from "@/core/contracts";
import { AppError } from "@/core/errors";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { getCatalogAdapter } from "@/server/adapters/catalog";
import { attachCatalogRelease } from "@/server/services/library";

export async function POST(
  request: Request,
  context: { params: Promise<{ hid: string; albumId: string }> },
) {
  const { hid, albumId } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(attachCatalogSchema, await readJson(request));
    const release = await getCatalogAdapter().lookupRelease(body.releaseId);
    if (!release) throw new AppError("not_found", "That catalog entry was not found");
    return attachCatalogRelease(auth, hid, albumId, {
      releaseId: release.releaseId,
      year: release.year,
      barcode: release.barcode,
      catalogNumber: release.catalogNumber,
      tracks: release.tracks,
      artworkRef: release.artworkRef,
    });
  });
}
