import { favoriteSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { listFavorites, setFavorite } from "@/server/services/library";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, (auth) => listFavorites(auth, hid));
}

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(favoriteSchema, await readJson(request));
    await setFavorite(auth, hid, body.albumId, body.favorite);
    return { ok: true };
  });
}
