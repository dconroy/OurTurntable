import { z } from "zod";
import { AppError } from "@/core/errors";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { createUserClient } from "@/server/supabase";

const schema = z.object({
  tokenHash: z.string().min(10),
  type: z.enum(["email", "recovery", "signup", "invite", "magiclink", "email_change"]),
});

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(schema, await readJson(request));
    const supabase = await createUserClient();
    const { error } = await supabase.auth.verifyOtp({
      token_hash: body.tokenHash,
      type: body.type,
    });
    if (error) throw new AppError("invalid_input", "This link is invalid or has expired");
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
