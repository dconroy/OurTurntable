import { withAuth } from "@/server/route";
import { listMembers } from "@/server/services/account";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, (auth) => listMembers(auth, hid));
}
