import { z } from "zod";
import { assertOrigin, jsonError, jsonOk, parseOrThrow, readJson } from "@/server/http";
import { confirmEmail, confirmRecovery } from "@/server/accounts";
import { setSessionCookie } from "@/server/session";

const schema = z.object({
  tokenHash: z.string().min(10),
  type: z.enum(["email", "recovery", "signup", "invite", "magiclink", "email_change"]),
});

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const body = parseOrThrow(schema, await readJson(request));
    const token =
      body.type === "recovery" ? await confirmRecovery(body.tokenHash) : await confirmEmail(body.tokenHash);
    await setSessionCookie(token);
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
