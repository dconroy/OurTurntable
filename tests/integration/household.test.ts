import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "../../src/types/database";

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";

function admin() {
  return createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createUser(email: string, password: string) {
  const service = admin();
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: email.split("@")[0] },
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  const userClient = createClient<Database>(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signed = await userClient.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  return { client: userClient, userId: data.user.id };
}

describe("household isolation", () => {
  it("lets a member add and search a record, and hides it from an outsider", async () => {
    const stamp = Date.now();
    const owner = await createUser(`owner-${stamp}@example.com`, "password12");
    const outsider = await createUser(`outsider-${stamp}@example.com`, "password12");

    const created = await owner.client.rpc("create_household", { p_name: "Test shelf" });
    expect(created.error).toBeNull();
    const household = created.data as { id: string };

    const added = await owner.client.rpc("add_copy", {
      p_household_id: household.id,
      p_creation_key: crypto.randomUUID(),
      p_artist_kind: "credited",
      p_artist_credit: "The Buoys",
      p_title: "Night Ferry",
      p_original_year: 1987,
      p_genre: null,
      p_tracks: [
        { discNumber: 1, ordinal: 1, positionText: "A1", side: "A", title: "Harbor Lights", durationMs: 225000 },
        { discNumber: 1, ordinal: 2, positionText: "B2", side: "B", title: "Foghorn", durationMs: null },
      ],
      p_location: "Drawer 3",
      p_notes: null,
      p_owner_user_id: null,
      p_acquired_on: null,
      p_duplicate_decision: null,
      p_acknowledged_copy_ids: null,
      p_album_id: null,
      p_release_group_id: null,
    } as never);
    expect(added.error).toBeNull();

    const search = await owner.client.rpc("search_library", {
      p_household_id: household.id,
      p_query: "foghorn",
      p_sort: "recent",
      p_limit: 20,
      p_offset: 0,
    });
    expect(search.error).toBeNull();
    const payload = search.data as { albums: Array<{ title: string }> };
    expect(payload.albums[0]?.title).toBe("Night Ferry");

    const hidden = await outsider.client.from("albums").select("id").eq("household_id", household.id);
    expect(hidden.data ?? []).toHaveLength(0);

    const stolen = await outsider.client.rpc("search_library", {
      p_household_id: household.id,
      p_query: "foghorn",
      p_sort: "recent",
      p_limit: 20,
      p_offset: 0,
    });
    expect(stolen.error).toBeTruthy();
  });

  it("retries the same creation key without adding a second copy", async () => {
    const stamp = Date.now();
    const owner = await createUser(`idem-${stamp}@example.com`, "password12");
    const created = await owner.client.rpc("create_household", { p_name: "Idem shelf" });
    const household = created.data as { id: string };
    const key = crypto.randomUUID();
    const payload = {
      p_household_id: household.id,
      p_creation_key: key,
      p_artist_kind: "credited",
      p_artist_credit: "The Buoys",
      p_title: "Night Ferry",
      p_original_year: 1987,
      p_genre: null,
      p_tracks: [{ discNumber: 1, ordinal: 1, positionText: "A1", side: "A", title: "Harbor Lights", durationMs: null }],
      p_location: "Drawer 3",
      p_notes: null,
      p_owner_user_id: null,
      p_acquired_on: null,
      p_duplicate_decision: null,
      p_acknowledged_copy_ids: null,
      p_album_id: null,
      p_release_group_id: null,
    };
    const first = await owner.client.rpc("add_copy", payload as never);
    const second = await owner.client.rpc("add_copy", payload as never);
    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    const copies = await owner.client.from("copies").select("id").eq("household_id", household.id);
    expect(copies.data).toHaveLength(1);
  });
});
