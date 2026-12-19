"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/client/api";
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

export function LibraryView({ householdId, householdName }: { householdId: string; householdName: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "recent";
  const view = params.get("view") ?? "grid";
  const [draft, setDraft] = useState(q);
  const [data, setData] = useState<LibraryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [revision, setRevision] = useState<number | null>(null);
  const [pendingNew, setPendingNew] = useState(0);

  useEffect(() => {
    const handle = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (draft) next.set("q", draft);
      else next.delete("q");
      router.replace(`/h/${householdId}?${next.toString()}`);
    }, 200);
    return () => clearTimeout(handle);
  }, [draft, householdId, params, router]);

  async function load() {
    try {
      const result = await api<LibraryResponse>(
        `/api/v1/households/${householdId}/library?q=${encodeURIComponent(q)}&sort=${sort}`,
      );
      setData(result);
      setError(null);
      setOffline(false);
      setPendingNew(0);
    } catch {
      if (!navigator.onLine) setOffline(true);
      else setError("Could not load the library");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId, q, sort]);

  useEffect(() => {
    async function poll() {
      if (document.hidden) return;
      try {
        const result = await api<{ revision: number }>(`/api/v1/households/${householdId}/revision`);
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

  const albums = data?.albums ?? [];
  const empty = data && data.copyCount === 0 && !q;

  const gridClass = useMemo(
    () => (view === "list" ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3 md:grid-cols-4"),
    [view],
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-muted">{householdName}</p>
          <h1 className="font-display text-3xl">Library</h1>
          <p className="text-muted">
            {data ? `${data.albumCount} albums · ${data.copyCount} copies` : "Loading…"}
          </p>
        </div>
        <Link href={`/h/${householdId}/add`} className="min-h-11 inline-flex items-center text-rust">
          Add
        </Link>
      </div>

      <div className="sticky top-0 z-[5] mt-4 bg-bg py-2">
        <label className="block">
          <span className="sr-only">Artist, album or song</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Artist, album or song"
            className="min-h-11 w-full rounded-[10px] border border-input-border bg-bg px-3"
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["recent", "artist", "title", "year"] as const).map((value) => (
            <button
              key={value}
              className={`min-h-11 rounded-[10px] px-3 ${sort === value ? "bg-surface" : ""}`}
              onClick={() => {
                const next = new URLSearchParams(params.toString());
                next.set("sort", value);
                router.replace(`/h/${householdId}?${next.toString()}`);
              }}
            >
              {value}
            </button>
          ))}
          <button
            className="min-h-11 rounded-[10px] px-3"
            onClick={() => {
              const next = new URLSearchParams(params.toString());
              next.set("view", view === "grid" ? "list" : "grid");
              router.replace(`/h/${householdId}?${next.toString()}`);
            }}
          >
            {view === "grid" ? "List" : "Grid"}
          </button>
        </div>
      </div>

      {pendingNew ? (
        <button className="mt-3 min-h-11 w-full rounded-[10px] bg-surface" onClick={() => void load()}>
          New records — tap to refresh
        </button>
      ) : null}

      {offline ? <p className="mt-4">You appear to be offline. Check the connection and try again.</p> : null}
      {error ? <p className="mt-4">{error}</p> : null}

      {empty ? (
        <div className="mt-10 space-y-3">
          <p>Add your first record</p>
          <Link href={`/h/${householdId}/add`} className="underline">
            Add a record
          </Link>
          <div>
            <Link href={`/h/${householdId}/household`} className="underline">
              Invite someone
            </Link>
          </div>
        </div>
      ) : null}

      {data && q && albums.length === 0 ? (
        <div className="mt-8 space-y-3">
          <p>No results</p>
          {data.incompleteTracklists ? (
            <p className="text-muted">{data.incompleteTracklists} records have no tracklist.</p>
          ) : null}
          <Button variant="secondary" onClick={() => setDraft("")}>
            Clear search
          </Button>
          <Link href={`/h/${householdId}/add`} className="block underline">
            Add a record
          </Link>
        </div>
      ) : null}

      <ul className={`mt-4 ${gridClass}`}>
        {albums.map((album) => {
          const artist = artistLabel(album.artistKind, album.artistCredit);
          const match = album.matches?.[0];
          const href = match
            ? `/h/${householdId}/albums/${album.id}?copy=${match.copyId ?? ""}&track=${encodeURIComponent(match.title)}`
            : `/h/${householdId}/albums/${album.id}`;
          return (
            <li key={album.id}>
              <Link href={href} className="block">
                <Sleeve title={album.title} artist={artist} artworkUrl={album.artworkRef} />
                <p className="mt-2 line-clamp-2 font-medium">{album.title}</p>
                <p className="text-muted">{artist}</p>
                {album.copyCount > 1 ? <p className="text-sm">{album.copyCount} copies</p> : null}
                {match ? (
                  <p className="text-sm">
                    {album.title} • {artist}
                    {match.position ? ` • ${match.position}` : ""}
                    {match.location ? ` • ${match.location}` : ""}
                    {match.tentative ? " • Reference" : ""}
                  </p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
