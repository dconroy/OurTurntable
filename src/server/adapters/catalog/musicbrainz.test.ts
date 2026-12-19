import { afterEach, expect, it, vi } from "vitest";
import { fakeCatalog } from "./fake";
import { musicbrainzCatalog } from "./musicbrainz";
import { albumReference } from "./reference";

vi.mock("@/server/env", () => ({ getEnv: () => ({}) }));
afterEach(() => vi.unstubAllGlobals());

const group = "aaaaaaaa-1111-3111-8111-111111111111";
const id = "bbbbbbbb-1111-4111-8111-111111111111";
const raw = { id, "release-group": { id: group.toUpperCase() }, artworkRef: "https://invalid.example" };

it("derives only group artwork across search, barcode and explicit lookup without fetching images", async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ releases: [raw] }))
    .mockResolvedValueOnce(Response.json({ releases: [raw] }))
    .mockResolvedValueOnce(Response.json(raw));
  vi.stubGlobal("fetch", request);
  const expected = {
    releaseGroupId: group,
    artworkRef: `https://coverartarchive.org/release-group/${group}/front-500`,
  };
  expect((await musicbrainzCatalog.search("Night Ferry"))[0]).toMatchObject(expected);
  expect((await musicbrainzCatalog.lookupBarcode("012345678905"))[0]).toMatchObject(expected);
  expect(await musicbrainzCatalog.lookupRelease(id)).toMatchObject(expected);
  expect(request).toHaveBeenCalledTimes(3);
});

it("never substitutes the release ID or accepts a path as a group ID", async () => {
  const releases = [{ id }, { id, "release-group": { id: `${group}/../other` } }];
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ releases })));
  for (const item of await musicbrainzCatalog.search("Night Ferry")) {
    expect(item.releaseGroupId).toBeNull();
    expect(item.artworkRef).toBeNull();
  }
});

it("requires an existing group or unambiguous exact album identity for references", async () => {
  const album = { title: "Night Ferry", artist_credit: "the  buoys", release_group_id: null };
  const editions = await fakeCatalog.search(album.title);
  const other = { ...editions[0]!, releaseGroupId: group };
  expect(albumReference(album, editions)?.artworkRef).toBeNull();
  expect(albumReference(album, [...editions, other])).toBeUndefined();
  expect(albumReference({ ...album, artist_credit: null }, editions)).toBeUndefined();
  expect(albumReference({ ...album, title: "Night" }, editions)).toBeUndefined();
  expect(albumReference({ ...album, release_group_id: group }, editions)).toBeUndefined();
  expect(albumReference({ ...album, release_group_id: group }, [...editions, other])).toBe(other);
});
