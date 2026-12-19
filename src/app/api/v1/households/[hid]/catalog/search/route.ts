import { catalogSearchSchema } from "@/core/contracts";
import { parseOrThrow } from "@/server/http";
import { withAuth } from "@/server/route";
import { getCatalogAdapter } from "@/server/adapters/catalog";
import { AppError } from "@/core/errors";
import { queryAsUser } from "@/server/db";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    const membership = await queryAsUser(
      auth.userId,
      `select role from public.memberships where household_id = $1 and user_id = $2`,
      [hid, auth.userId],
    );
    if (!membership[0]) throw new AppError("not_found", "Not found");
    const url = new URL(request.url);
    const query = parseOrThrow(catalogSearchSchema, { q: url.searchParams.get("q") ?? "" });
    const results = await getCatalogAdapter().search(query.q);
    return { results };
  });
}
