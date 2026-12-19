import { withAuth } from "@/server/route";
import { revokeInvite, rotateInvite } from "@/server/services/invites";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    await revokeInvite(auth, id);
    return { ok: true };
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, (auth) => rotateInvite(auth, id));
}
