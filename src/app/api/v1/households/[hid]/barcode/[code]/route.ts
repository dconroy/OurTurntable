import { normalizeBarcode } from "@/core/barcode";
import { AppError } from "@/core/errors";
import { withAuth } from "@/server/route";
import { getCatalogAdapter } from "@/server/adapters/catalog";

export async function GET(
  request: Request,
  context: { params: Promise<{ hid: string; code: string }> },
) {
  const { hid, code } = await context.params;
  return withAuth(request, async (auth) => {
    const parsed = normalizeBarcode(decodeURIComponent(code));
    if (!parsed) throw new AppError("invalid_input", "That barcode is not valid");
    const { data: membership } = await auth.supabase
      .from("memberships")
      .select("role")
      .eq("household_id", hid)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (!membership) throw new AppError("not_found", "Not found");

    const { data: releases } = await auth.supabase
      .from("releases")
      .select("id, album_id, barcode_gtin14, barcode_raw")
      .eq("household_id", hid)
      .eq("barcode_gtin14", parsed.gtin14);
    const albumIds = [...new Set((releases ?? []).map((r) => r.album_id))];
    const { data: copies } = albumIds.length
      ? await auth.supabase
          .from("copies")
          .select("id, album_id, location, confirmed_release_id")
          .eq("household_id", hid)
          .in("album_id", albumIds)
          .is("archived_at", null)
      : { data: [] };

    let catalog: unknown[] = [];
    try {
      catalog = await getCatalogAdapter().lookupBarcode(parsed.digits);
    } catch {
      catalog = [];
    }

    return {
      barcode: parsed,
      owned: copies ?? [],
      catalog,
      alreadyOwned: (copies ?? []).length > 0,
    };
  });
}
