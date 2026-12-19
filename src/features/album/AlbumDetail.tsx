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
import styles from "./Album.module.css";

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
    artist_credit: string | null;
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

export function AlbumDetail({
  householdId,
  albumId,
}: {
  householdId: string;
  albumId: string;
}) {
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
  const [retry, setRetry] = useState(0);

  async function load() {
    const result = await api<Detail>(
      `/api/v1/households/${householdId}/albums/${albumId}`,
    );
    setData(result);
    setCopyId(
      (current) =>
        current ??
        requestedCopy ??
        result.copies.find((c) => !c.archived_at)?.id ??
        null,
    );
    if (features.favorites()) {
      const ids = await api<string[]>(`/api/v1/households/${householdId}/favorites`);
      setFavorite(ids.includes(albumId));
    }
  }

  useEffect(() => {
    void load().catch((err) => {
      if (!navigator.onLine) setError("You’re offline. Reconnect to load this album.");
      else if (err instanceof ApiError && [401, 403].includes(err.status))
        setError("You don’t have access to this album.");
      else setError("Could not load this album.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId, householdId, retry]);

  // Manual saves return before optional artwork lookup. Refresh only the cover,
  // without replacing any copy edits or blocking the saved album view.
  const waitingForArt = params.get("added") === "1" && data?.album.artwork_ref === null;
  useEffect(() => {
    if (!waitingForArt) return;
    const controller = new AbortController();
    const timers = [1500, 5500].map((delay) =>
      window.setTimeout(async () => {
        try {
          const result = await api<Detail>(
            `/api/v1/households/${householdId}/albums/${albumId}`,
            {
              signal: controller.signal,
            },
          );
          const artwork = result.album.artwork_ref;
          if (artwork)
            setData((current) =>
              current?.album.id === albumId
                ? { ...current, album: { ...current.album, artwork_ref: artwork } }
                : current,
            );
        } catch {
          // Keep the typographic sleeve when offline or the request was cancelled.
        }
      }, delay),
    );
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      controller.abort();
    };
  }, [albumId, householdId, waitingForArt]);

  if (error)
    return (
      <div role="alert">
        ⚠ {error}{" "}
        <Button
          variant="secondary"
          onClick={() => {
            setError(null);
            setRetry(retry + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  if (!data) return <p role="status">Loading…</p>;

  const artist = artistLabel(data.album.artist_kind, data.album.artist_credit);
  const activeCopies = data.copies.filter((c) => !c.archived_at);
  const copy = activeCopies.find((c) => c.id === copyId) ?? activeCopies[0];
  const releaseId = copy?.confirmed_release_id ?? data.album.reference_release_id;
  const edition = data.releases.find((r) => r.id === releaseId);
  const tracks = data.tracks.filter((t) => t.release_id === releaseId);
  const reference =
    !copy?.confirmed_release_id && Boolean(data.album.reference_release_id);
  const multipleDiscs = new Set(tracks.map((track) => track.disc_number)).size > 1;
  const groups: Array<{ disc: number; side: string | null; rows: Detail["tracks"] }> =
    [];
  for (const track of tracks) {
    const last = groups.at(-1);
    if (last && last.disc === track.disc_number && last.side === track.side)
      last.rows.push(track);
    else groups.push({ disc: track.disc_number, side: track.side, rows: [track] });
  }

  return (
    <article className={styles.album}>
      <div className={styles.feature}>
        <div className={styles.cover}>
          <Sleeve
            title={data.album.title}
            artist={artist}
            artworkUrl={data.album.artwork_ref}
          />
        </div>
        <div>
          <header>
            <p className={styles.artist}>{artist}</p>
            <h1 className="font-display">{data.album.title}</h1>
            <p className="text-muted text-base">
              {[data.album.original_year, data.album.genre].filter(Boolean).join(" · ")}
            </p>
          </header>

          {features.favorites() ? (
            <Button
              className="mt-3"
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

          {activeCopies.length > 1 ? (
            <div role="group" aria-label="Choose a copy" className={styles.copies}>
              {activeCopies.map((c, index) => (
                <button
                  key={c.id}
                  aria-pressed={c.id === copy?.id}
                  onClick={() => setCopyId(c.id)}
                >
                  Copy {index + 1}
                  {c.location ? ` · ${c.location}` : ""}
                </button>
              ))}
            </div>
          ) : null}

          <section className={styles.tracklist} aria-labelledby="tracklist">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="tracklist" className="font-display text-3xl">
                Tracklist
              </h2>
              {tracks.length ? (
                <span className="text-muted text-sm">
                  {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
                </span>
              ) : null}
            </div>
            {reference ? (
              <p className="text-muted text-sm">
                Reference tracklist • Your edition may differ
              </p>
            ) : null}
            {!reference && edition?.release_year ? (
              <p className="text-muted text-sm">Edition · {edition.release_year}</p>
            ) : null}
            {!tracks.length ? (
              <p className="text-muted mt-3">
                Find tracklist — add tracks from the album or by hand.
              </p>
            ) : null}
            {groups.map(({ disc, side, rows }, index) => (
              <div key={index} className="mt-5">
                {multipleDiscs || side ? (
                  <h3 className={styles.side}>
                    {[multipleDiscs && `Disc ${disc}`, side && `Side ${side}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </h3>
                ) : null}
                <ol>
                  {rows.map((track) => {
                    const matched =
                      highlight &&
                      track.title.toLowerCase().includes(highlight.toLowerCase());
                    return (
                      <li
                        key={track.ordinal}
                        className={matched ? styles.match : undefined}
                      >
                        <span>{track.position_text ?? track.ordinal}</span>
                        <div>
                          {matched ? <mark>{track.title}</mark> : track.title}
                          {track.artist_credit ? (
                            <p className="text-muted text-sm">{track.artist_credit}</p>
                          ) : null}
                        </div>
                        <span>{formatDuration(track.duration_ms)}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>
      </div>

      {copy ? (
        <section className={`${styles.details} space-y-3`}>
          <h2 className="font-display text-3xl">Copy details</h2>
          <p>Location: {copy.location || "Not set"}</p>
          {copy.notes ? <p>{copy.notes}</p> : null}
          <form
            key={`${copy.id}-${copy.version}`}
            className={styles.fields}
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
                  setConflict(
                    "Someone else changed this copy. The latest values are shown. Apply your change again if you still want it.",
                  );
                  await load();
                }
              } finally {
                setSaving(false);
              }
            }}
          >
            <Field
              label="Edit location"
              name="location"
              defaultValue={copy.location ?? ""}
            />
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
                      setConflict(
                        "Someone else changed this copy. Reload and try again.",
                      );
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
                <div
                  key={item.releaseId}
                  className="rounded-[10px] border border-divider p-3"
                >
                  <p>
                    {item.title} • {item.artist}
                    {item.year ? ` • ${item.year}` : ""}
                  </p>
                  <Button
                    className="mt-2"
                    variant="secondary"
                    onClick={async () => {
                      await api(
                        `/api/v1/households/${householdId}/albums/${albumId}/catalog`,
                        {
                          method: "POST",
                          body: JSON.stringify({ releaseId: item.releaseId }),
                        },
                      );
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
              if (
                !confirm(
                  `Archive ${data.album.title}${copy.location ? ` (${copy.location})` : ""}?`,
                )
              )
                return;
              const archived = await api<{ id: string; version: number }>(
                `/api/v1/copies/${copy.id}/archive`,
                {
                  method: "POST",
                  body: JSON.stringify({ expectedVersion: copy.version }),
                },
              );
              setUndo({ id: archived.id, version: archived.version });
              await load();
            }}
          >
            Archive this copy
          </Button>
        </section>
      ) : null}

      {undo ? (
        <p role="status">
          Copy archived.{" "}
          <button
            className="underline min-h-11"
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

      <AppDialog
        open={Boolean(conflict)}
        title="This copy changed"
        onClose={() => setConflict(null)}
      >
        <p>{conflict}</p>
        <Button onClick={() => setConflict(null)}>Keep editing</Button>
      </AppDialog>
    </article>
  );
}
