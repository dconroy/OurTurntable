import { withAuth } from "@/server/route";
import { removeMember } from "@/server/services/account";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ hid: string; userId: string }> },
) {
  const { hid, userId } = await context.params;
  return withAuth(request, async (auth) => {
    await removeMember(auth, hid, userId);
    return { ok: true };
  });
}
