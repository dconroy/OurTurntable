import type { CatalogRelease } from "./types";

function normalize(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

// Only for the album's reference metadata, never a copy's confirmed edition.
export function albumReference(
  album: { release_group_id: string | null; artist_credit: string | null; title: string },
  results: CatalogRelease[],
) {
  if (album.release_group_id) {
    return results.find((item) => item.releaseGroupId === album.release_group_id);
  }
  const artist = normalize(album.artist_credit ?? "");
  const title = normalize(album.title);
  if (!artist || !title) return;
  const matches = results.filter(
    (item) => normalize(item.artist) === artist && normalize(item.title) === title,
  );
  const group = matches[0]?.releaseGroupId;
  if (!group || matches.some((item) => item.releaseGroupId !== group)) return;
  return matches[0];
}
