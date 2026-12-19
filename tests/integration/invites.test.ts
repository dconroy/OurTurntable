import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "../../src/types/database";

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";

async function createUser(email: string) {
  const service = createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: "password12",
    email_confirm: true,
    user_metadata: { display_name: email.split("@")[0] },
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  const client = createClient<Database>(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signed = await client.auth.signInWithPassword({ email, password: "password12" });
  if (signed.error) throw signed.error;
  return client;
}

describe("invitations", () => {
  it("lets the invited account join once and rejects a different account", async () => {
    const stamp = Date.now();
    const owner = await createUser(`invite-owner-${stamp}@example.com`);
    const guestEmail = `invite-guest-${stamp}@example.com`;
    const guest = await createUser(guestEmail);
    const guestId = (await guest.auth.getUser()).data.user?.id;
    const stranger = await createUser(`invite-stranger-${stamp}@example.com`);

    const household = (await owner.rpc("create_household", { p_name: "Invite shelf" })).data as { id: string };
    const issued = await owner.rpc("issue_invite", {
      p_household_id: household.id,
      p_email: guestEmail,
    });
    expect(issued.error).toBeNull();
    const token = (issued.data as Array<{ token: string }>)[0]?.token;
    expect(token).toBeTruthy();

    const wrong = await stranger.rpc("accept_invite", { p_token: token! });
    expect(wrong.error).toBeTruthy();

    const [first, second] = await Promise.all([
      guest.rpc("accept_invite", { p_token: token! }),
      guest.rpc("accept_invite", { p_token: token! }),
    ]);
    expect(first.error ?? second.error).toBeNull();

    const memberships = await guest
      .from("memberships")
      .select("household_id")
      .eq("household_id", household.id)
      .eq("user_id", guestId!);
    expect(memberships.data).toHaveLength(1);
  });
});
