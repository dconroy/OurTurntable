import { AppError } from "@/core/errors";
import type { z } from "zod";
import type { addCopySchema, editCopySchema } from "@/core/contracts";
import type { AuthContext } from "../auth";
import { rpc } from "../rpc";

export async function searchLibrary(
  auth: AuthContext,
  householdId: string,
  query: string,
  sort: string,
  offset = 0,
) {
  return rpc(auth.supabase, "search_library", {
    p_household_id: householdId,
    p_query: query,
    p_sort: sort,
    p_limit: 50,
    p_offset: offset,
  });
}

export async function getAlbum(auth: AuthContext, householdId: string, albumId: string) {
  const { data: album, error } = await auth.supabase
    .from("albums")
    .select("*")
    .eq("household_id", householdId)
    .eq("id", albumId)
    .maybeSingle();
  if (error) throw error;
  if (!album) throw new AppError("not_found", "Not found");

  const { data: copies } = await auth.supabase
    .from("copies")
    .select("*")
    .eq("household_id", householdId)
    .eq("album_id", albumId)
    .order("created_at");
  const { data: releases } = await auth.supabase
    .from("releases")
    .select("*")
    .eq("household_id", householdId)
    .eq("album_id", albumId);
  const releaseIds = (releases ?? []).map((r) => r.id);
  const { data: tracks } = releaseIds.length
    ? await auth.supabase
        .from("tracks")
        .select("*")
        .in("release_id", releaseIds)
        .order("disc_number")
        .order("ordinal")
    : { data: [] };

  return { album, copies: copies ?? [], releases: releases ?? [], tracks: tracks ?? [] };
}

export async function addCopy(
  auth: AuthContext,
  householdId: string,
  input: z.infer<typeof addCopySchema>,
) {
  const result = await rpc<Record<string, unknown>>(auth.supabase, "add_copy", {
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
  return rpc(auth.supabase, "edit_copy", {
    p_copy_id: copyId,
    p_expected_version: input.expectedVersion,
    p_location: input.location ?? null,
    p_notes: input.notes ?? null,
    p_owner_user_id: input.ownerUserId ?? null,
    p_acquired_on: input.acquiredOn ?? null,
  });
}

export async function archiveCopy(auth: AuthContext, copyId: string, expectedVersion: number) {
  return rpc(auth.supabase, "archive_copy", {
    p_copy_id: copyId,
    p_expected_version: expectedVersion,
  });
}

export async function restoreCopy(auth: AuthContext, copyId: string, expectedVersion: number) {
  return rpc(auth.supabase, "restore_copy", {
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
  return rpc(auth.supabase, "change_copy_match", {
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
  return rpc(auth.supabase, "replace_release_tracks", {
    p_release_id: releaseId,
    p_expected_version: expectedVersion,
    p_tracks: tracks,
  });
}

export async function listArchived(auth: AuthContext, householdId: string) {
  const { data: membership } = await auth.supabase
    .from("memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", auth.userId)
    .maybeSingle();
  if (!membership) throw new AppError("not_found", "Not found");
  const { data, error } = await auth.supabase
    .from("copies")
    .select("*, albums(title, artist_credit, artist_kind)")
    .eq("household_id", householdId)
    .not("archived_at", "is", null)
    .order("archived_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function recentLocations(auth: AuthContext, householdId: string) {
  const { data, error } = await auth.supabase
    .from("copies")
    .select("location")
    .eq("household_id", householdId)
    .not("location", "is", null)
    .order("updated_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return [...new Set((data ?? []).map((r) => r.location).filter(Boolean))];
}

export async function setFavorite(
  auth: AuthContext,
  householdId: string,
  albumId: string,
  favorite: boolean,
) {
  await rpc(auth.supabase, "set_favorite", {
    p_household_id: householdId,
    p_album_id: albumId,
    p_favorite: favorite,
  });
}

export async function listFavorites(auth: AuthContext, householdId: string) {
  const { data, error } = await auth.supabase
    .from("favorites")
    .select("album_id")
    .eq("household_id", householdId)
    .eq("user_id", auth.userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.album_id);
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
  return rpc(auth.supabase, "attach_catalog_release", {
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
