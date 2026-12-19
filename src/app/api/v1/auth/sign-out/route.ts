import { assertOrigin, jsonError, jsonOk } from "@/server/http";
import { createUserClient } from "@/server/supabase";

export async function POST(request: Request) {
  try {
    assertOrigin(request, null);
    const supabase = await createUserClient();
    await supabase.auth.signOut();
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
