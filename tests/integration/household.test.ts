import { describe, expect, it } from "vitest";
import { createConfirmedUser } from "../../src/server/accounts";
import { queryAsUser, rpcAsUser } from "../../src/server/db";

describe("household isolation", () => {
  it("lets a member add and search a record, and hides it from an outsider", async () => {
    const stamp = Date.now();
    const ownerId = await createConfirmedUser(`owner-${stamp}@example.com`, "password12", "Owner");
    const outsiderId = await createConfirmedUser(`outsider-${stamp}@example.com`, "password12", "Outsider");

    const household = await rpcAsUser<{ id: string }>(ownerId, "create_household", { p_name: "Test shelf" });

    const added = await rpcAsUser<Record<string, unknown>>(ownerId, "add_copy", {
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
    });
    expect(added).toBeTruthy();

    const search = await rpcAsUser<{ albums: Array<{ title: string }> }>(ownerId, "search_library", {
      p_household_id: household.id,
      p_query: "foghorn",
      p_sort: "recent",
      p_limit: 20,
      p_offset: 0,
    });
    expect(search.albums[0]?.title).toBe("Night Ferry");

    const hidden = await queryAsUser(outsiderId, `select id from public.albums where household_id = $1`, [
      household.id,
    ]);
    expect(hidden).toHaveLength(0);

    await expect(
      rpcAsUser(outsiderId, "search_library", {
        p_household_id: household.id,
        p_query: "foghorn",
        p_sort: "recent",
        p_limit: 20,
        p_offset: 0,
      }),
    ).rejects.toBeTruthy();
  });

  it("retries the same creation key without adding a second copy", async () => {
    const stamp = Date.now();
    const ownerId = await createConfirmedUser(`idem-${stamp}@example.com`, "password12", "Owner");
    const household = await rpcAsUser<{ id: string }>(ownerId, "create_household", { p_name: "Idem shelf" });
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
    await rpcAsUser(ownerId, "add_copy", payload);
    await rpcAsUser(ownerId, "add_copy", payload);
    const copies = await queryAsUser(ownerId, `select id from public.copies where household_id = $1`, [
      household.id,
    ]);
    expect(copies).toHaveLength(1);
  });
});
