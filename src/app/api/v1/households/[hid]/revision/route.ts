import { withAuth } from "@/server/route";
import { getRevision } from "@/server/services/account";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => ({ revision: await getRevision(auth, hid) }));
}
