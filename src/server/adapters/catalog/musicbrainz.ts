import { z } from "zod";
import { getEnv } from "@/server/env";
import type { CatalogAdapter, CatalogRelease } from "./types";

const BASE = "https://musicbrainz.org/ws/2";
// Older MusicBrainz identifiers include UUIDv3, not just UUIDv4.
const mbid = z.uuid().transform((id) => id.toLowerCase());

async function mbFetch(path: string): Promise<unknown> {
  const env = getEnv();
  const contact = env.MUSICBRAINZ_CONTACT ?? "dev@localhost";
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": `OurTurntable/0.1 ( ${contact} )`,
    },
  });
  if (response.status === 503 || response.status === 429) {
    const retry = response.headers.get("retry-after");
    throw Object.assign(new Error("MusicBrainz throttled"), {
      retryAfter: retry ? Number(retry) : 1,
    });
  }
  if (!response.ok) {
    throw new Error(`MusicBrainz error ${response.status}`);
  }
  return response.json();
}

function mapRelease(raw: Record<string, unknown>): CatalogRelease {
  const artistCredit = Array.isArray(raw["artist-credit"])
    ? (raw["artist-credit"] as Array<{ name?: string }>).map((a) => a.name).filter(Boolean).join(", ")
    : "Unknown artist";
  const media = Array.isArray(raw.media) ? (raw.media as Array<Record<string, unknown>>) : [];
  const tracks: CatalogRelease["tracks"] = [];
  media.forEach((medium, discIndex) => {
    const list = Array.isArray(medium.tracks) ? (medium.tracks as Array<Record<string, unknown>>) : [];
    list.forEach((track, index) => {
      const number = String(track.number ?? index + 1);
      const side = /^[A-Za-z]/.test(number) ? number[0]!.toUpperCase() : null;
      tracks.push({
        discNumber: discIndex + 1,
        ordinal: index + 1,
        positionText: number,
        side,
        title: String(track.title ?? "Untitled"),
        durationMs: typeof track.length === "number" ? track.length : null,
      });
    });
  });
  const yearText = typeof raw.date === "string" ? raw.date.slice(0, 4) : "";
  const group = mbid.safeParse((raw["release-group"] as { id?: unknown } | null)?.id);
  const releaseGroupId = group.data ?? null;
  return {
    provider: "musicbrainz",
    releaseGroupId,
    artworkRef: releaseGroupId
      ? `https://coverartarchive.org/release-group/${releaseGroupId}/front-500`
      : null,
    releaseId: String(raw.id),
    title: String(raw.title ?? "Untitled"),
    artist: artistCredit,
    year: yearText ? Number(yearText) : null,
    barcode: typeof raw.barcode === "string" ? raw.barcode : null,
    catalogNumber: null,
    format: "Vinyl",
    tracks,
  };
}

export const musicbrainzCatalog: CatalogAdapter = {
  async search(query: string) {
    const q = encodeURIComponent(`release:"${query}" AND format:vinyl`);
    const json = (await mbFetch(`/release/?query=${q}&fmt=json&limit=10`)) as {
      releases?: Array<Record<string, unknown>>;
    };
    return (json.releases ?? []).map(mapRelease);
  },
  async lookupBarcode(barcode: string) {
    const digits = barcode.replace(/\D/g, "");
    const variants = new Set([digits, digits.replace(/^0/, ""), digits.padStart(13, "0")]);
    const q = encodeURIComponent(
      [...variants].map((v) => `barcode:${v}`).join(" OR ") + " AND format:vinyl",
    );
    const json = (await mbFetch(`/release/?query=${q}&fmt=json&limit=10`)) as {
      releases?: Array<Record<string, unknown>>;
    };
    return (json.releases ?? []).map(mapRelease);
  },
  async lookupRelease(releaseId: string) {
    if (!mbid.safeParse(releaseId).success) return null;
    const json = (await mbFetch(
      `/release/${releaseId}?inc=recordings+media+artist-credits+labels+release-groups&fmt=json`,
    )) as Record<string, unknown>;
    return mapRelease(json);
  },
};
