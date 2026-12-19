import { resetRequestSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { createUserClient } from "@/server/supabase";
import { getEnv } from "@/server/env";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(resetRequestSchema, await readJson(request));
    const supabase = await createUserClient();
    await supabase.auth.resetPasswordForEmail(body.email, {
      redirectTo: `${getEnv().APP_URL}/auth/confirm`,
    });
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
