import { libraryQuerySchema } from "@/core/contracts";
import { withAuth } from "@/server/route";
import { searchLibrary } from "@/server/services/library";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    const url = new URL(request.url);
    const query = libraryQuerySchema.parse({
      q: url.searchParams.get("q") ?? "",
      sort: url.searchParams.get("sort") ?? "recent",
      view: url.searchParams.get("view") ?? "grid",
      cursor: url.searchParams.get("cursor") ?? undefined,
    });
    const offset = query.cursor ? Number(query.cursor) || 0 : 0;
    return searchLibrary(auth, hid, query.q, query.sort, offset);
  });
}
