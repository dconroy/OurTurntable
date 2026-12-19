import { cookies } from "next/headers";
import { pendingInviteSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { getOptionalAuth } from "@/server/auth";
import { previewInvite } from "@/server/services/invites";

const COOKIE = "or-invite";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(pendingInviteSchema, await readJson(request));
    const store = await cookies();
    store.set(COOKIE, body.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 30,
    });
    const auth = await getOptionalAuth(request);
    const preview = auth ? await previewInvite(auth, body.token) : { status: "pending" };
    return jsonOk({ ok: true, preview });
  } catch (error) {
    return jsonError(error);
  }
}

export async function GET(request: Request) {
  try {
    const store = await cookies();
    const token = store.get(COOKIE)?.value;
    if (!token) return jsonOk({ token: null, preview: null });
    const auth = await getOptionalAuth(request);
    const preview = auth ? await previewInvite(auth, token) : { status: "pending" };
    return jsonOk({ tokenPresent: true, preview });
  } catch (error) {
    return jsonError(error);
  }
}
