import { signUpSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { signUp } from "@/server/accounts";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(signUpSchema, await readJson(request));
    await signUp(body.email, body.password, body.displayName);
    return jsonOk({ ok: true, needsVerification: true });
  } catch (error) {
    return jsonError(error);
  }
}
