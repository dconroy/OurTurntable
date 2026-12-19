import { signUpSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { createUserClient } from "@/server/supabase";
import { getEnv } from "@/server/env";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(signUpSchema, await readJson(request));
    const supabase = await createUserClient();
    const { error } = await supabase.auth.signUp({
      email: body.email,
      password: body.password,
      options: {
        data: { display_name: body.displayName },
        emailRedirectTo: `${getEnv().APP_URL}/auth/confirm`,
      },
    });
    if (error) {
      return jsonError(Object.assign(new Error("Could not create the account"), { details: "invalid_input" }));
    }
    return jsonOk({ ok: true, needsVerification: true });
  } catch (error) {
    return jsonError(error);
  }
}
