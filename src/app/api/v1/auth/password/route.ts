import { resetPasswordSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { getAuthContext } from "@/server/auth";
import { updatePassword } from "@/server/accounts";

export async function POST(request: Request) {
  try {
    const auth = await getAuthContext(request);
    assertOrigin(request, auth);
    const body = parseOrThrow(resetPasswordSchema, await readJson(request));
    await updatePassword(auth.userId, body.password);
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
