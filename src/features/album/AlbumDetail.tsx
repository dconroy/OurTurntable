"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { artistLabel } from "@/core/normalize";
import { formatDuration } from "@/core/tracklist";
import { features } from "@/core/features";
import { Sleeve } from "@/ui/Sleeve";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { AppDialog } from "@/ui/Dialog";

type Detail = {
  album: {
    id: string;
    title: string;
    artist_kind: "credited" | "various" | "unknown";
    artist_credit: string | null;
    original_year: number | null;
    genre: string | null;
    artwork_ref: string | null;
    reference_release_id: string | null;
  };
  copies: Array<{
    id: string;
    confirmed_release_id: string | null;
    location: string | null;
    notes: string | null;
    owner_user_id: string | null;
    version: number;
    archived_at: string | null;
  }>;
  releases: Array<{
    id: string;
    source: string;
    release_year: number | null;
    catalog_number: string | null;
    version: number;
  }>;
  tracks: Array<{
    release_id: string;
    disc_number: number;
    ordinal: number;
    position_text: string | null;
    side: string | null;
    title: string;
    duration_ms: number | null;
  }>;
};

type CatalogHit = {
  title: string;
  artist: string;
  year: number | null;
  releaseId: string;
  catalogNumber: string | null;
};

export function AlbumDetail({ householdId, albumId }: { householdId: string; albumId: string }) {
  const params = useSearchParams();
  const highlight = params.get("track");
  const requestedCopy = params.get("copy");
  const [data, setData] = useState<Detail | null>(null);
  const [copyId, setCopyId] = useState<string | null>(requestedCopy);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ id: string; version: number } | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [catalog, setCatalog] = useState<CatalogHit[]>([]);
  const [saving, setSaving] = useState(false);

  async function load() {
    const result = await api<Detail>(`/api/v1/households/${householdId}/albums/${albumId}`);
    setData(result);
    setCopyId((current) => current ?? requestedCopy ?? result.copies.find((c) => !c.archived_at)?.id ?? null);
    if (features.favorites()) {
      const ids = await api<string[]>(`/api/v1/households/${householdId}/favorites`);
      setFavorite(ids.includes(albumId));
    }
  }

  useEffect(() => {
    void load().catch(() => setError("Could not load this album"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId, householdId]);

  if (error) return <p>{error}</p>;
  if (!data) return <p>Loading…</p>;

  const artist = artistLabel(data.album.artist_kind, data.album.artist_credit);
  const copy = data.copies.find((c) => c.id === copyId) ?? data.copies[0];
  const releaseId = copy?.confirmed_release_id ?? data.album.reference_release_id;
  const tracks = data.tracks.filter((t) => t.release_id === releaseId);
  const reference = !copy?.confirmed_release_id && Boolean(data.album.reference_release_id);
  const sides = [...new Set(tracks.map((t) => t.side).filter(Boolean))];

  return (
    <article className="space-y-6">
      <Sleeve title={data.album.title} artist={artist} artworkUrl={data.album.artwork_ref} />
      <div>
        <h1 className="font-display text-[30px]">{data.album.title}</h1>
        <p>{artist}</p>
        {data.album.original_year ? <p className="text-muted">{data.album.original_year}</p> : null}
      </div>

      {features.favorites() ? (
        <Button
          variant="secondary"
          onClick={async () => {
            await api(`/api/v1/households/${householdId}/favorites`, {
              method: "POST",
              body: JSON.stringify({ albumId, favorite: !favorite }),
            });
            setFavorite((value) => !value);
          }}
        >
          {favorite ? "Remove favorite" : "Favorite"}
        </Button>
      ) : null}

      {data.copies.filter((c) => !c.archived_at).length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {data.copies
            .filter((c) => !c.archived_at)
            .map((c) => (
              <button
                key={c.id}
                className={`min-h-11 rounded-[10px] px-3 ${c.id === copy?.id ? "bg-surface" : ""}`}
                onClick={() => setCopyId(c.id)}
              >
                {c.location || "Shared copy"}
              </button>
            ))}
        </div>
      ) : null}

      {copy && !copy.archived_at ? (
        <section className="space-y-2">
          <p>Location: {copy.location || "Not set"}</p>
          {copy.notes ? <p>{copy.notes}</p> : null}
          <form
            className="space-y-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setSaving(true);
              try {
                await api(`/api/v1/copies/${copy.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    expectedVersion: copy.version,
                    location: form.get("location"),
                    notes: form.get("notes"),
                  }),
                });
                setConflict(null);
                await load();
              } catch (err) {
                if (err instanceof ApiError && err.code === "stale_version") {
                  setConflict("Someone else changed this copy. The latest values are shown. Apply your change again if you still want it.");
                  await load();
                }
              } finally {
                setSaving(false);
              }
            }}
          >
            <Field label="Edit location" name="location" defaultValue={copy.location ?? ""} />
            <Field label="Notes" name="notes" defaultValue={copy.notes ?? ""} />
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? "Saving…" : "Save copy"}
            </Button>
          </form>
          {data.releases.length ? (
            <label className="block space-y-1">
              <span className="text-[15px] text-muted">Edition</span>
              <select
                className="min-h-11 w-full rounded-[10px] border border-input-border bg-bg px-3"
                value={copy.confirmed_release_id ?? ""}
                onChange={async (event) => {
                  try {
                    await api(`/api/v1/copies/${copy.id}/match`, {
                      method: "PUT",
                      body: JSON.stringify({
                        expectedVersion: copy.version,
                        confirmedReleaseId: event.target.value || null,
                      }),
                    });
                    await load();
                  } catch (err) {
                    if (err instanceof ApiError && err.code === "stale_version") {
                      setConflict("Someone else changed this copy. Reload and try again.");
                      await load();
                    }
                  }
                }}
              >
                <option value="">Use album reference</option>
                {data.releases.map((release) => (
                  <option key={release.id} value={release.id}>
                    {release.source === "manual" ? "Manual" : "Catalog"}
                    {release.release_year ? ` • ${release.release_year}` : ""}
                    {release.catalog_number ? ` • ${release.catalog_number}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {features.catalog() ? (
            <div className="space-y-2">
              <Button
                variant="secondary"
                onClick={async () => {
                  const result = await api<{ results: CatalogHit[] }>(
                    `/api/v1/households/${householdId}/catalog/search?q=${encodeURIComponent(`${artist} ${data.album.title}`)}`,
                  );
                  setCatalog(result.results);
                }}
              >
                Find in catalog
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  await api(`/api/v1/copies/${copy.id}/enrich`, { method: "POST" });
                }}
              >
                Queue catalog lookup
              </Button>
              {catalog.map((item) => (
                <div key={item.releaseId} className="rounded-[10px] border border-divider p-3">
                  <p>
                    {item.title} • {item.artist}
                    {item.year ? ` • ${item.year}` : ""}
                  </p>
                  <Button
                    className="mt-2"
                    variant="secondary"
                    onClick={async () => {
                      await api(`/api/v1/households/${householdId}/albums/${albumId}/catalog`, {
                        method: "POST",
                        body: JSON.stringify({ releaseId: item.releaseId }),
                      });
                      await load();
                    }}
                  >
                    Link this edition
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
          <Button
            variant="secondary"
            onClick={async () => {
              if (!confirm(`Archive ${data.album.title}${copy.location ? ` (${copy.location})` : ""}?`)) return;
              const archived = await api<{ id: string; version: number }>(`/api/v1/copies/${copy.id}/archive`, {
                method: "POST",
                body: JSON.stringify({ expectedVersion: copy.version }),
              });
              setUndo({ id: archived.id, version: archived.version });
              await load();
            }}
          >
            Archive this copy
          </Button>
        </section>
      ) : null}

      {undo ? (
        <p>
          Copy archived.{" "}
          <button
            className="underline"
            onClick={async () => {
              await api(`/api/v1/copies/${undo.id}/restore`, {
                method: "POST",
                body: JSON.stringify({ expectedVersion: undo.version }),
              });
              setUndo(null);
              await load();
            }}
          >
            Undo
          </button>
        </p>
      ) : null}

      <section>
        <h2 className="font-display text-2xl">Tracklist</h2>
        {reference ? <p className="text-muted">Reference tracklist • Your edition may differ</p> : null}
        {!tracks.length ? <p>Find tracklist — add tracks from the album or by hand.</p> : null}
        {sides.length
          ? sides.map((side) => (
              <div key={side} className="mt-3">
                <h3>Side {side}</h3>
                <ol>
                  {tracks
                    .filter((t) => t.side === side)
                    .map((t) => (
                      <li
                        key={`${t.disc_number}-${t.ordinal}`}
                        className={`flex justify-between gap-3 py-1 ${highlight && t.title.toLowerCase().includes(highlight.toLowerCase()) ? "bg-surface" : ""}`}
                      >
                        <span>
                          {t.position_text ?? t.ordinal}. {t.title}
                        </span>
                        <span className="text-muted">{formatDuration(t.duration_ms)}</span>
                      </li>
                    ))}
                </ol>
              </div>
            ))
          : (
            <ol>
              {tracks.map((t) => (
                <li
                  key={`${t.disc_number}-${t.ordinal}`}
                  className={`flex justify-between gap-3 py-1 ${highlight && t.title.toLowerCase().includes(highlight.toLowerCase()) ? "bg-surface" : ""}`}
                >
                  <span>
                    {t.position_text ?? t.ordinal}. {t.title}
                  </span>
                  <span className="text-muted">{formatDuration(t.duration_ms)}</span>
                </li>
              ))}
            </ol>
          )}
      </section>

      <AppDialog open={Boolean(conflict)} title="This copy changed" onClose={() => setConflict(null)}>
        <p>{conflict}</p>
        <Button onClick={() => setConflict(null)}>Keep editing</Button>
      </AppDialog>
    </article>
  );
}
