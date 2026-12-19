import { addCopySchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { addCopy } from "@/server/services/library";

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(
    request,
    async (auth) => {
      const body = parseOrThrow(addCopySchema, await readJson(request));
      return addCopy(auth, hid, body);
    },
    { status: 201 },
  );
}
