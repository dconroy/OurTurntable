import { normalizeBarcode } from "@/core/barcode";
import { AppError } from "@/core/errors";
import { withAuth } from "@/server/route";
import { getCatalogAdapter } from "@/server/adapters/catalog";
import { queryAsUser } from "@/server/db";

export async function GET(
  request: Request,
  context: { params: Promise<{ hid: string; code: string }> },
) {
  const { hid, code } = await context.params;
  return withAuth(request, async (auth) => {
    const parsed = normalizeBarcode(decodeURIComponent(code));
    if (!parsed) throw new AppError("invalid_input", "That barcode is not valid");
    const membership = await queryAsUser(
      auth.userId,
      `select role from public.memberships where household_id = $1 and user_id = $2`,
      [hid, auth.userId],
    );
    if (!membership[0]) throw new AppError("not_found", "Not found");

    const releases = await queryAsUser<{ album_id: string }>(
      auth.userId,
      `select id, album_id, barcode_gtin14, barcode_raw
       from public.releases
       where household_id = $1 and barcode_gtin14 = $2`,
      [hid, parsed.gtin14],
    );
    const albumIds = [...new Set(releases.map((r) => r.album_id))];
    const copies = albumIds.length
      ? await queryAsUser(
          auth.userId,
          `select id, album_id, location, confirmed_release_id
           from public.copies
           where household_id = $1 and album_id = any($2::uuid[]) and archived_at is null`,
          [hid, albumIds],
        )
      : [];

    let catalog: unknown[] = [];
    try {
      catalog = await getCatalogAdapter().lookupBarcode(parsed.digits);
    } catch {
      catalog = [];
    }

    return {
      barcode: parsed,
      owned: copies,
      catalog,
      alreadyOwned: copies.length > 0,
    };
  });
}
