"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/client/api";
import styles from "./Library.module.css";
import { artistLabel } from "@/core/normalize";
import { Sleeve } from "@/ui/Sleeve";
import { Button } from "@/ui/Button";

type AlbumCard = {
  id: string;
  title: string;
  artistKind: "credited" | "various" | "unknown";
  artistCredit: string | null;
  originalYear: number | null;
  artworkRef: string | null;
  copyCount: number;
  matches?: Array<{
    copyId?: string;
    title: string;
    position: string | null;
    side: string | null;
    location: string | null;
    tentative: boolean;
  }> | null;
};

type LibraryResponse = {
  albums: AlbumCard[];
  albumCount: number;
  copyCount: number;
  incompleteTracklists: number;
};

// The API returns up to 50 albums. Keep a lookahead for filtered results,
// since albumCount counts the whole household rather than matching albums.
const PAGE_SIZE = 48;

function updateQuery(key: string, value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  if (key === "q" || key === "sort") url.searchParams.delete("cursor");
  window.history.replaceState(null, "", url);
}

export function LibraryView({
  householdId,
  householdName,
}: {
  householdId: string;
  householdName: string;
}) {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "recent";
  const view = params.get("view") === "list" ? "list" : "grid";
  const cursor = Number(params.get("cursor"));
  const offset =
    cursor > 0 && cursor <= 2147483647 && cursor % PAGE_SIZE === 0 ? cursor : 0;
  const heading = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState(q);
  const [data, setData] = useState<LibraryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [revision, setRevision] = useState<number | null>(null);
  const [pendingNew, setPendingNew] = useState(0);

  useEffect(() => {
    if (draft === q) return;
    const handle = setTimeout(() => updateQuery("q", draft), 200);
    return () => clearTimeout(handle);
  }, [draft, q]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ q, sort, cursor: String(offset) });
    async function load() {
      setError(null);
      setData(null);
      try {
        const result = await api<LibraryResponse>(
          `/api/v1/households/${householdId}/library?${query}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setData(result);
        setPendingNew(0);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (!navigator.onLine)
          setError("You appear to be offline. Check the connection and try again.");
        else if (err instanceof ApiError && [401, 403].includes(err.status))
          setError("You don’t have access to this library.");
        else setError("Could not load the library.");
      }
    }
    void load();
    return () => controller.abort();
  }, [householdId, q, sort, offset, refresh]);

  useEffect(() => {
    async function poll() {
      if (document.hidden) return;
      try {
        const result = await api<{ revision: number }>(
          `/api/v1/households/${householdId}/revision`,
        );
        if (revision != null && result.revision !== revision) {
          setPendingNew(1);
        }
        setRevision(result.revision);
      } catch {
        // ignore poll errors
      }
    }
    const timer = window.setInterval(() => void poll(), 3000);
    const onFocus = () => void poll();
    window.addEventListener("focus", onFocus);
    return () => {
      if (timer) window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [householdId, revision]);

  const albums = data?.albums.slice(0, PAGE_SIZE) ?? [];
  const empty = data && data.copyCount === 0 && !q;

  const hasNext = (data?.albums.length ?? 0) > PAGE_SIZE;
  function goTo(start: number) {
    updateQuery("cursor", start ? String(start) : "");
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  return (
    <div className={styles.library}>
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className={styles.label}>{householdName}</p>
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-display text-[clamp(2.7rem,6vw,4.5rem)] leading-none tracking-tight mt-2"
          >
            Library
          </h1>
          <p role="status" className="text-muted text-sm tabular-nums">
            {data
              ? `${data.albumCount} ${data.albumCount === 1 ? "album" : "albums"} · ${data.copyCount} ${data.copyCount === 1 ? "copy" : "copies"}`
              : error
                ? null
                : "Loading…"}
          </p>
        </div>
        <Link href={`/h/${householdId}/add`} className={styles.add}>
          <span aria-hidden="true">+</span> Add
          <span className="hidden sm:inline">&nbsp;a record</span>
        </Link>
      </header>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <span className="sr-only">Artist, album or song</span>
          <input
            type="search"
            maxLength={200}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Artist, album or song"
            className="min-h-11 w-full min-w-0 pl-11 pr-3 text-base placeholder:text-muted"
          />
        </label>
        <label className={styles.sort}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 6h18M3 12h12M3 18h6" />
          </svg>
          <select
            aria-label="Sort albums"
            value={sort}
            onChange={(event) => updateQuery("sort", event.target.value)}
          >
            <option value="recent">Recent</option>
            <option value="artist">Artist</option>
            <option value="title">Title</option>
            <option value="year">Year</option>
          </select>
        </label>
        <div role="group" aria-label="Library view" className={styles.views}>
          {(["grid", "list"] as const).map((mode) => (
            <button
              key={mode}
              aria-label={mode === "grid" ? "Grid" : "List"}
              aria-pressed={view === mode}
              onClick={() => updateQuery("view", mode)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  d={
                    mode === "grid"
                      ? "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"
                      : "M3 5h3m3 0h12M3 12h3m3 0h12M3 19h3m3 0h12"
                  }
                />
              </svg>
            </button>
          ))}
        </div>
      </div>

      {pendingNew ? (
        <button
          className="mt-3 min-h-11 w-full rounded-[10px] bg-surface"
          onClick={() => setRefresh(refresh + 1)}
        >
          New records — tap to refresh
        </button>
      ) : null}

      {error ? (
        <div role="alert" className="mt-4">
          ⚠ {error}{" "}
          <Button variant="secondary" onClick={() => setRefresh(refresh + 1)}>
            Retry
          </Button>
        </div>
      ) : null}

      {empty ? (
        <div className="mt-10 space-y-3">
          <p className="font-display text-3xl">Add your first record</p>
          <Link
            href={`/h/${householdId}/add`}
            className="inline-flex items-center min-h-11 underline"
          >
            Add a record
          </Link>
          <div>
            <Link
              href={`/h/${householdId}/household`}
              className="inline-flex items-center min-h-11 underline"
            >
              Invite someone
            </Link>
          </div>
        </div>
      ) : null}

      {data && q && !offset && albums.length === 0 ? (
        <div className="mt-8 space-y-3">
          <p role="status" className="font-display text-3xl">
            No results
          </p>
          {data.incompleteTracklists ? (
            <p className="text-muted">
              {data.incompleteTracklists} records have no tracklist.
            </p>
          ) : null}
          <Button variant="secondary" onClick={() => setDraft("")}>
            Clear search
          </Button>
          <Link
            href={`/h/${householdId}/add`}
            className="flex items-center min-h-11 underline"
          >
            Add a record
          </Link>
        </div>
      ) : null}

      <ul className={styles[view]}>
        {albums.map((album) => {
          const artist = artistLabel(album.artistKind, album.artistCredit);
          const match = album.matches?.[0];
          const href = match
            ? `/h/${householdId}/albums/${album.id}?copy=${match.copyId ?? ""}&track=${encodeURIComponent(match.title)}`
            : `/h/${householdId}/albums/${album.id}`;
          return (
            <li key={album.id}>
              <Link href={href} className={styles.record}>
                <div className={styles.art}>
                  <Sleeve
                    title={album.title}
                    artist={artist}
                    artworkUrl={album.artworkRef}
                  />
                </div>
                <div>
                  <p className={`${styles.title} font-display`}>{album.title}</p>
                  <p className="text-muted text-sm">
                    {artist}
                    {album.originalYear ? ` · ${album.originalYear}` : ""}
                  </p>
                  {album.copyCount > 1 ? (
                    <p className={styles.label}>{album.copyCount} copies</p>
                  ) : null}
                  {match ? (
                    <p className="text-sm text-rust mt-2">
                      ♪ {match.title}
                      {match.position
                        ? ` • ${match.position}`
                        : match.side
                          ? ` • Side ${match.side}`
                          : ""}
                      {match.location ? ` • ${match.location}` : ""}
                      {match.tentative ? " • Reference" : ""}
                    </p>
                  ) : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {data && (offset > 0 || hasNext) ? (
        <nav aria-label="Album pages" className={styles.pages}>
          {offset > 0 ? (
            <button onClick={() => goTo(offset - PAGE_SIZE)}>← Previous</button>
          ) : (
            <span />
          )}
          <span role="status">
            {albums.length ? `Page ${offset / PAGE_SIZE + 1}` : "No more albums"}
          </span>
          {hasNext ? (
            <button onClick={() => goTo(offset + PAGE_SIZE)}>Next →</button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
