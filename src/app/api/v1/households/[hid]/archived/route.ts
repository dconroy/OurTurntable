import { withAuth } from "@/server/route";
import { listArchived } from "@/server/services/library";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, (auth) => listArchived(auth, hid));
}
