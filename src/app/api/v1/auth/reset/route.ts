import { resetRequestSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { requestPasswordReset } from "@/server/accounts";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(resetRequestSchema, await readJson(request));
    await requestPasswordReset(body.email);
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
