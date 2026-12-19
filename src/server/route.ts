import { NextResponse } from "next/server";
import { getAuthContext, getOptionalAuth, type AuthContext } from "./auth";
import { assertOrigin, jsonError, jsonOk } from "./http";

export async function withAuth(
  request: Request,
  handler: (auth: AuthContext) => Promise<unknown>,
  options?: { status?: number },
): Promise<NextResponse> {
  try {
    const auth = await getAuthContext(request);
    assertOrigin(request, auth);
    const data = await handler(auth);
    return jsonOk(data, options?.status ?? 200);
  } catch (error) {
    return jsonError(error);
  }
}

export async function withOptionalAuth(
  request: Request,
  handler: (auth: AuthContext | null) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const auth = await getOptionalAuth(request);
    assertOrigin(request, auth);
    const data = await handler(auth);
    return jsonOk(data);
  } catch (error) {
    return jsonError(error);
  }
}
