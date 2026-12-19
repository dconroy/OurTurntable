"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { parseTracklist } from "@/core/tracklist";
import { Button } from "@/ui/Button";
import { Area, Field } from "@/ui/Field";

export function ManualAddForm({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [artistKind, setArtistKind] = useState<"credited" | "various" | "unknown">("credited");
  const [tracksText, setTracksText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ copyIds: string[]; albumId: string } | null>(null);
  const [pending, setPending] = useState(false);
  const parsed = useMemo(() => parseTracklist(tracksText), [tracksText]);
  const creationKey = useMemo(() => crypto.randomUUID(), []);
  const [locations, setLocations] = useState<string[]>([]);

  useEffect(() => {
    void api<string[]>(`/api/v1/households/${householdId}/locations`)
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [householdId]);

  async function save(decision?: "add_another" | "different_album") {
    setPending(true);
    setError(null);
    const form = document.getElementById("manual-add") as HTMLFormElement;
    const data = new FormData(form);
    try {
      const result = await api<{ copy?: { album_id: string }; albumId?: string }>(
        `/api/v1/households/${householdId}/copies`,
        {
          method: "POST",
          body: JSON.stringify({
            creationKey,
            artistKind,
            artistCredit: data.get("artist"),
            title: data.get("title"),
            originalYear: data.get("year") ? Number(data.get("year")) : null,
            location: data.get("location") || null,
            notes: data.get("notes") || null,
            tracks: parsed.map((t) => ({
              discNumber: t.discNumber,
              ordinal: t.ordinal,
              positionText: t.positionText,
              side: t.side,
              title: t.title,
              durationMs: t.durationMs,
            })),
            duplicateDecision: decision ?? null,
            acknowledgedCopyIds: duplicate?.copyIds,
          }),
        },
      );
      const albumId = result.albumId ?? result.copy?.album_id;
      router.push(albumId ? `/h/${householdId}/albums/${albumId}?added=1` : `/h/${householdId}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "duplicate") {
        const details = err.details as { copyIds?: string[]; albumId?: string };
        setDuplicate({ copyIds: details.copyIds ?? [], albumId: details.albumId ?? "" });
      } else {
        setError(err instanceof ApiError ? err.message : "Could not save");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      id="manual-add"
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={artistKind === "credited" ? "primary" : "secondary"} onClick={() => setArtistKind("credited")}>
          Credited artist
        </Button>
        <Button type="button" variant={artistKind === "various" ? "primary" : "secondary"} onClick={() => setArtistKind("various")}>
          Various Artists
        </Button>
        <Button type="button" variant={artistKind === "unknown" ? "primary" : "secondary"} onClick={() => setArtistKind("unknown")}>
          Unknown artist
        </Button>
      </div>
      {artistKind === "credited" ? <Field label="Artist" name="artist" required autoFocus /> : null}
      <Field label="Title" name="title" required />
      <Field label="Original year" name="year" inputMode="numeric" />
      <Field label="Location" name="location" placeholder="Drawer 3" list="recent-locations" />
      <datalist id="recent-locations">
        {locations.map((location) => (
          <option key={location} value={location} />
        ))}
      </datalist>
      <Area
        label="Tracks, one per line. Example: A1 Harbor Lights 3:45"
        name="tracks"
        value={tracksText}
        onChange={(e) => setTracksText(e.target.value)}
      />
      {parsed.length ? (
        <ol className="text-sm text-muted">
          {parsed.map((t) => (
            <li key={`${t.discNumber}-${t.ordinal}`}>
              {t.positionText ?? t.ordinal}. {t.title}
            </li>
          ))}
        </ol>
      ) : null}
      <Area label="Notes" name="notes" />
      {error ? <p role="alert">{error}</p> : null}
      {duplicate ? (
        <div className="space-y-2 rounded-[10px] border border-divider p-3">
          <p>This looks like a record already on your shelf.</p>
          <Button type="button" variant="secondary" onClick={() => router.push(`/h/${householdId}/albums/${duplicate.albumId}`)}>
            View existing
          </Button>
          <Button type="button" onClick={() => void save("add_another")}>
            Add another copy
          </Button>
          <Button type="button" variant="secondary" onClick={() => void save("different_album")}>
            Add as a different album
          </Button>
          <Button type="button" variant="ghost" onClick={() => setDuplicate(null)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Saving…" : "Save"}
        </Button>
      )}
    </form>
  );
}
