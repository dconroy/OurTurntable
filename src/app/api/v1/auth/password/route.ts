import { resetPasswordSchema } from "@/core/contracts";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { createUserClient } from "@/server/supabase";
import { AppError } from "@/core/errors";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(resetPasswordSchema, await readJson(request));
    const supabase = await createUserClient();
    const { error } = await supabase.auth.updateUser({ password: body.password });
    if (error) throw new AppError("invalid_input", "Could not update the password");
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
