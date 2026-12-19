import { withAuth } from "@/server/route";
import { getAlbum } from "@/server/services/library";

export async function GET(
  request: Request,
  context: { params: Promise<{ hid: string; albumId: string }> },
) {
  const { hid, albumId } = await context.params;
  return withAuth(request, (auth) => getAlbum(auth, hid, albumId));
}
