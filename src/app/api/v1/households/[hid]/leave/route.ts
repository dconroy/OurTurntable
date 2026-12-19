import { withAuth } from "@/server/route";
import { leaveHousehold } from "@/server/services/account";

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    await leaveHousehold(auth, hid);
    return { ok: true };
  });
}
