"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Sleeve } from "@/ui/Sleeve";

type Result = {
  title: string;
  artist: string;
  year: number | null;
  releaseGroupId: string | null;
  artworkRef: string | null;
  releaseId: string;
  barcode: string | null;
  catalogNumber: string | null;
  tracks: Array<{
    discNumber: number;
    ordinal: number;
    positionText: string | null;
    side: string | null;
    title: string;
    durationMs: number | null;
  }>;
};

export function CatalogSearch({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const creationKey = useMemo(() => crypto.randomUUID(), []);

  async function add(item: Result, decision?: "add_another" | "different_album") {
    setPendingId(item.releaseId);
    setError(null);
    try {
      const saved = await api<{ albumId?: string; copy?: { album_id: string } }>(
        `/api/v1/households/${householdId}/copies`,
        {
          method: "POST",
          body: JSON.stringify({
            creationKey,
            artistKind: "credited",
            artistCredit: item.artist,
            title: item.title,
            originalYear: item.year,
            tracks: item.tracks,
            releaseGroupId: item.releaseGroupId,
            duplicateDecision: decision ?? null,
          }),
        },
      );
      const albumId = saved.albumId ?? saved.copy?.album_id;
      if (albumId) {
        await api(`/api/v1/households/${householdId}/albums/${albumId}/catalog`, {
          method: "POST",
          body: JSON.stringify({ releaseId: item.releaseId }),
        });
        router.push(`/h/${householdId}/albums/${albumId}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "duplicate") {
        setError(
          "This looks like a record already on your shelf. Add it from the manual form to choose a duplicate action, or pick a different edition.",
        );
      } else if (err instanceof ApiError && err.code === "adapter_unavailable") {
        setError("Catalog lookup is unavailable. You can still add a record by hand.");
      } else {
        setError(
          err instanceof ApiError ? err.message : "Could not add that catalog record",
        );
      }
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">Catalog search</h2>
      <Field label="Artist or album" value={q} onChange={(e) => setQ(e.target.value)} />
      <Button
        type="button"
        variant="secondary"
        onClick={async () => {
          setError(null);
          try {
            const data = await api<{ results: Result[] }>(
              `/api/v1/households/${householdId}/catalog/search?q=${encodeURIComponent(q)}`,
            );
            setResults(data.results);
          } catch (err) {
            setResults([]);
            setError(
              err instanceof ApiError
                ? err.message
                : "Catalog lookup is unavailable. You can still add a record by hand.",
            );
          }
        }}
      >
        Search catalog
      </Button>
      {error ? <p role="alert">{error}</p> : null}
      <ul className="space-y-2">
        {results.map((item) => (
          <li
            key={item.releaseId}
            className="grid grid-cols-[30%_1fr] items-start gap-4 border-t border-divider py-4"
          >
            <Sleeve
              title={item.title}
              artist={item.artist}
              artworkUrl={item.artworkRef}
            />
            <div className="min-w-0 wrap-anywhere">
              <p className="font-display text-xl">{item.title}</p>
              <p className="text-sm text-muted">
                {item.artist}
                {item.year ? ` · ${item.year}` : ""}
              </p>
              {item.catalogNumber ? (
                <p className="text-muted">{item.catalogNumber}</p>
              ) : null}
              <Button
                className="mt-2"
                disabled={pendingId === item.releaseId}
                onClick={() => void add(item)}
              >
                {pendingId === item.releaseId ? "Saving…" : "Add this edition"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
