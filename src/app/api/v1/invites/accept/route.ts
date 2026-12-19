import { cookies } from "next/headers";
import { pendingInviteSchema } from "@/core/contracts";
import { AppError } from "@/core/errors";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { acceptInvite } from "@/server/services/invites";

export async function POST(request: Request) {
  return withAuth(request, async (auth) => {
    const store = await cookies();
    let token = store.get("or-invite")?.value;
    if (!token) {
      const body = parseOrThrow(pendingInviteSchema.partial(), await readJson(request).catch(() => ({})));
      token = body.token;
    }
    if (!token) throw new AppError("invite_invalid", "This invitation cannot be used");
    const household = await acceptInvite(auth, token);
    store.delete("or-invite");
    return household;
  });
}
