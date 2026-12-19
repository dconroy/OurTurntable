import { renameHouseholdSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { renameHousehold, setLastHousehold } from "@/server/services/account";

export async function PATCH(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    const body = parseOrThrow(renameHouseholdSchema, await readJson(request));
    return renameHousehold(auth, hid, body.name);
  });
}

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, async (auth) => {
    await setLastHousehold(auth, hid);
    return { ok: true };
  });
}
