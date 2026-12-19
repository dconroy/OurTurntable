import { assertOrigin, jsonError, jsonOk } from "@/server/http";
import { clearSessionCookie, deleteSession, readRequestSessionToken } from "@/server/session";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const token = await readRequestSessionToken(request);
    if (token) await deleteSession(token);
    await clearSessionCookie();
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
