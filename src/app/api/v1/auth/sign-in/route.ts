import { signInSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { signIn } from "@/server/accounts";
import { setSessionCookie } from "@/server/session";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(signInSchema, await readJson(request));
    const token = await signIn(body.email, body.password);
    await setSessionCookie(token);
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
