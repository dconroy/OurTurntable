import { startSessionSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { startSession } from "@/server/services/scans";

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(
    request,
    async (auth) => {
      const body = parseOrThrow(startSessionSchema, await readJson(request));
      return startSession(auth, hid, body.defaultLocation ?? null, body.defaultOwnerUserId ?? null);
    },
    { status: 201 },
  );
}
