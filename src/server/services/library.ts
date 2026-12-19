import { AppError } from "@/core/errors";
import type { z } from "zod";
import type { addCopySchema, editCopySchema } from "@/core/contracts";
import type { AuthContext } from "../auth";
import { queryAsUser } from "../db";
import { rpc } from "../rpc";
import { getCatalogAdapter } from "../adapters/catalog";
import { albumReference } from "../adapters/catalog/reference";

export async function fillMissingCover(auth: AuthContext, householdId: string, albumId: string) {
  const [album] = await queryAsUser<{
    version: number; title: string; artist_credit: string; release_group_id: null;
  }>(auth.userId, `select version, title, artist_credit, release_group_id from public.albums
     where household_id = $1 and id = $2 and artwork_ref is null
       and artist_credit is not null and release_group_id is null`, [householdId, albumId]);
  if (!album) return;
  const matches = await getCatalogAdapter().search(album.title);
  const reference = albumReference(album, matches);
  if (reference?.artworkRef && reference.releaseGroupId) {
    await rpc(auth, "fill_album_cover", {
      p_household_id: householdId,
      p_album_id: albumId,
      p_version: album.version,
      p_group_id: reference.releaseGroupId,
    });
  }
}

export async function searchLibrary(
  auth: AuthContext,
  householdId: string,
  query: string,
  sort: string,
  offset = 0,
) {
  return rpc(auth, "search_library", {
    p_household_id: householdId,
    p_query: query,
    p_sort: sort,
    p_limit: 50,
    p_offset: offset,
  });
}

export async function getAlbum(auth: AuthContext, householdId: string, albumId: string) {
  const albums = await queryAsUser(
    auth.userId,
    `select * from public.albums where household_id = $1 and id = $2`,
    [householdId, albumId],
  );
  const album = albums[0];
  if (!album) throw new AppError("not_found", "Not found");

  const copies = await queryAsUser(
    auth.userId,
    `select * from public.copies where household_id = $1 and album_id = $2 order by created_at`,
    [householdId, albumId],
  );
  const releases = await queryAsUser<{ id: string }>(
    auth.userId,
    `select * from public.releases where household_id = $1 and album_id = $2`,
    [householdId, albumId],
  );
  const releaseIds = releases.map((r) => r.id);
  const tracks = releaseIds.length
    ? await queryAsUser(
        auth.userId,
        `select * from public.tracks where release_id = any($1::uuid[]) order by disc_number, ordinal`,
        [releaseIds],
      )
    : [];

  return { album, copies, releases, tracks };
}

export async function addCopy(
  auth: AuthContext,
  householdId: string,
  input: z.infer<typeof addCopySchema>,
) {
  const result = await rpc<Record<string, unknown>>(auth, "add_copy", {
    p_household_id: householdId,
    p_creation_key: input.creationKey,
    p_artist_kind: input.artistKind,
    p_artist_credit: input.artistCredit ?? null,
    p_title: input.title,
    p_original_year: input.originalYear ?? null,
    p_genre: input.genre ?? null,
    p_tracks: input.tracks ?? null,
    p_location: input.location ?? null,
    p_notes: input.notes ?? null,
    p_owner_user_id: input.ownerUserId ?? null,
    p_acquired_on: input.acquiredOn ?? null,
    p_duplicate_decision: input.duplicateDecision ?? null,
    p_acknowledged_copy_ids: input.acknowledgedCopyIds ?? null,
    p_album_id: input.albumId ?? null,
    p_release_group_id: input.releaseGroupId ?? null,
  });
  if (result?.duplicate || result?.archived) {
    throw new AppError("duplicate", "This album is already on your shelf", { details: result });
  }
  return result;
}

export async function editCopy(
  auth: AuthContext,
  copyId: string,
  input: z.infer<typeof editCopySchema>,
) {
  return rpc(auth, "edit_copy", {
    p_copy_id: copyId,
    p_expected_version: input.expectedVersion,
    p_location: input.location ?? null,
    p_notes: input.notes ?? null,
    p_owner_user_id: input.ownerUserId ?? null,
    p_acquired_on: input.acquiredOn ?? null,
  });
}

export async function archiveCopy(auth: AuthContext, copyId: string, expectedVersion: number) {
  return rpc(auth, "archive_copy", {
    p_copy_id: copyId,
    p_expected_version: expectedVersion,
  });
}

export async function restoreCopy(auth: AuthContext, copyId: string, expectedVersion: number) {
  return rpc(auth, "restore_copy", {
    p_copy_id: copyId,
    p_expected_version: expectedVersion,
  });
}

export async function changeMatch(
  auth: AuthContext,
  copyId: string,
  expectedVersion: number,
  confirmedReleaseId: string | null,
) {
  return rpc(auth, "change_copy_match", {
    p_copy_id: copyId,
    p_expected_version: expectedVersion,
    p_confirmed_release_id: confirmedReleaseId,
  });
}

export async function replaceTracks(
  auth: AuthContext,
  releaseId: string,
  expectedVersion: number,
  tracks: unknown,
) {
  return rpc(auth, "replace_release_tracks", {
    p_release_id: releaseId,
    p_expected_version: expectedVersion,
    p_tracks: tracks,
  });
}

export async function listArchived(auth: AuthContext, householdId: string) {
  const membership = await queryAsUser(
    auth.userId,
    `select role from public.memberships where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  if (!membership[0]) throw new AppError("not_found", "Not found");
  return queryAsUser(
    auth.userId,
    `select c.*, json_build_object('title', a.title, 'artist_credit', a.artist_credit, 'artist_kind', a.artist_kind) as albums
     from public.copies c
     join public.albums a on a.id = c.album_id
     where c.household_id = $1 and c.archived_at is not null
     order by c.archived_at desc`,
    [householdId],
  );
}

export async function recentLocations(auth: AuthContext, householdId: string) {
  const rows = await queryAsUser<{ location: string | null }>(
    auth.userId,
    `select location from public.copies
     where household_id = $1 and location is not null
     order by updated_at desc
     limit 20`,
    [householdId],
  );
  return [...new Set(rows.map((r) => r.location).filter(Boolean))];
}

export async function setFavorite(
  auth: AuthContext,
  householdId: string,
  albumId: string,
  favorite: boolean,
) {
  await rpc(auth, "set_favorite", {
    p_household_id: householdId,
    p_album_id: albumId,
    p_favorite: favorite,
  });
}

export async function listFavorites(auth: AuthContext, householdId: string) {
  const rows = await queryAsUser<{ album_id: string }>(
    auth.userId,
    `select album_id from public.favorites where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  return rows.map((r) => r.album_id);
}

export async function attachCatalogRelease(
  auth: AuthContext,
  householdId: string,
  albumId: string,
  release: {
    releaseId: string;
    year: number | null;
    barcode: string | null;
    catalogNumber: string | null;
    tracks: unknown;
    artworkRef?: string | null;
  },
) {
  return rpc(auth, "attach_catalog_release", {
    p_household_id: householdId,
    p_album_id: albumId,
    p_provider_release_id: release.releaseId,
    p_release_year: release.year ?? 0,
    p_barcode_raw: release.barcode ?? "",
    p_catalog_number: release.catalogNumber ?? "",
    p_tracks: release.tracks,
    p_artwork_ref: release.artworkRef ?? "",
  });
}

export async function randomAlbum(auth: AuthContext, householdId: string) {
  const result = (await searchLibrary(auth, householdId, "", "recent")) as {
    albums?: Array<{ id: string }>;
  };
  const albums = result.albums ?? [];
  if (!albums.length) return null;
  return albums[Math.floor(Math.random() * albums.length)] ?? null;
}

export async function getCopyHousehold(auth: AuthContext, copyId: string) {
  const rows = await queryAsUser<{ household_id: string }>(
    auth.userId,
    `select household_id from public.copies where id = $1`,
    [copyId],
  );
  return rows[0] ?? null;
}

export async function listReleaseTracks(auth: AuthContext, releaseId: string) {
  return queryAsUser(
    auth.userId,
    `select * from public.tracks where release_id = $1 order by disc_number, ordinal`,
    [releaseId],
  );
}
