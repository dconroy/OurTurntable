import { signInSchema } from "@/core/contracts";
import { AppError } from "@/core/errors";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { createUserClient } from "@/server/supabase";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(signInSchema, await readJson(request));
    const supabase = await createUserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });
    if (error) {
      throw new AppError("unauthenticated", "Email or password is incorrect");
    }
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
