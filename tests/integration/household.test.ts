import { describe, expect, it } from "vitest";
import { createConfirmedUser } from "../../src/server/accounts";
import { queryAsUser, rpcAsService, rpcAsUser } from "../../src/server/db";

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

    const [album] = await queryAsUser<{ id: string; version: number }>(
      ownerId, "select id, version from public.albums where household_id = $1", [household.id],
    );
    const group = crypto.randomUUID();
    const cover = (user: string, version = album!.version) =>
      rpcAsUser<boolean>(user, "fill_album_cover", {
        p_household_id: household.id, p_album_id: album!.id, p_version: version, p_group_id: group,
      });
    await expect(cover(outsiderId)).rejects.toBeTruthy();
    const email = `member-${stamp}@example.com`;
    const member = await createConfirmedUser(email, "password12", "Member");
    const invite = await rpcAsUser<{ token: string }>(ownerId, "issue_invite", {
      p_household_id: household.id, p_email: email,
    });
    await rpcAsUser(member, "accept_invite", { p_token: invite.token });
    expect(await cover(ownerId, album!.version + 1)).toBe(false);
    expect(await cover(member)).toBe(true);
    expect(await cover(ownerId, album!.version + 1)).toBe(false);
    const [saved] = await queryAsUser(ownerId, "select artwork_ref from public.albums where id = $1", [album!.id]);
    expect(saved).toEqual({ artwork_ref: `https://coverartarchive.org/release-group/${group}/front-500` });
    await rpcAsUser(ownerId, "remove_member", { p_household_id: household.id, p_user_id: member });
    await expect(cover(member)).rejects.toBeTruthy();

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
    const copies = await queryAsUser(ownerId, `select id, album_id, confirmed_release_id from public.copies where household_id = $1`, [
      household.id,
    ]);
    expect(copies).toHaveLength(1);

    const copy = copies[0]!;
    const release = {
      p_provider_release_id: crypto.randomUUID(), p_release_year: 1987,
      p_barcode_raw: "", p_catalog_number: "", p_tracks: payload.p_tracks, p_artwork_ref: "",
    };
    const attach = (art: string) => rpcAsUser<{ id: string }>(ownerId, "attach_catalog_release", {
      p_household_id: household.id, p_album_id: copy.album_id, ...release, p_artwork_ref: art,
    });
    const first = await attach("");
    const artwork = `https://coverartarchive.org/release-group/${crypto.randomUUID()}/front-500`;
    expect(await rpcAsService("worker_apply_enrichment", {
      p_copy_id: copy.id, ...release, p_artwork_ref: artwork,
    })).toBe(first.id);
    expect((await attach("different")).id).toBe(first.id);
    expect(await queryAsUser(ownerId, `
      select a.artwork_ref, c.confirmed_release_id,
        (select count(*)::int from public.tracks where release_id = $2) as tracks
      from public.albums a join public.copies c on c.album_id = a.id where c.id = $1`,
      [copy.id, first.id])).toEqual([{ artwork_ref: artwork, confirmed_release_id: copy.confirmed_release_id, tracks: 1 }]);
  });
});
