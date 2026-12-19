import { withAuth } from "@/server/route";
import { listReview } from "@/server/services/scans";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, (auth) => listReview(auth, hid));
}
