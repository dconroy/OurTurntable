import { catalogSearchSchema } from "@/core/contracts";
import { parseOrThrow } from "@/server/http";
import { withAuth } from "@/server/route";
import { getCatalogAdapter } from "@/server/adapters/catalog";
import { AppError } from "@/core/errors";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    const { data } = await auth.supabase
      .from("memberships")
      .select("role")
      .eq("household_id", hid)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (!data) throw new AppError("not_found", "Not found");
    const url = new URL(request.url);
    const query = parseOrThrow(catalogSearchSchema, { q: url.searchParams.get("q") ?? "" });
    const results = await getCatalogAdapter().search(query.q);
    return { results };
  });
}
