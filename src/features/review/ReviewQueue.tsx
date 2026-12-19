"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/client/api";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";

type Item = {
  id: string;
  state: string;
  version: number;
  candidates: { artist?: string | null; title?: string | null } | null;
  capture_id: string;
};

export function ReviewQueue({ householdId }: { householdId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { artist: string; title: string }>>({});

  async function load() {
    setItems(await api(`/api/v1/households/${householdId}/review`));
  }

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId]);

  if (!items.length) return <p>Nothing to review.</p>;

  return (
    <ul className="space-y-4">
      {error ? <p role="alert">{error}</p> : null}
      {items.map((item) => {
        const draft = drafts[item.id] ?? {
          artist: item.candidates?.artist ?? "",
          title: item.candidates?.title ?? "",
        };
        return (
          <li key={item.id} className="rounded-[10px] border border-divider p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/v1/scan-captures/${item.capture_id}/thumbnail`}
              alt=""
              className="aspect-square w-40 object-cover"
            />
            <p className="mt-2">
              {item.state === "needs_review" || item.state === "ready"
                ? `${item.candidates?.title ?? "Unknown"} • ${item.candidates?.artist ?? "Unknown"}`
                : item.state}
            </p>
            <div className="mt-2 space-y-2">
              <Field
                label="Artist"
                value={draft.artist}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, [item.id]: { ...draft, artist: event.target.value } }))
                }
              />
              <Field
                label="Title"
                value={draft.title}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, [item.id]: { ...draft, title: event.target.value } }))
                }
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                onClick={async () => {
                  setError(null);
                  try {
                    await api(`/api/v1/scan-items/${item.id}/review`, {
                      method: "POST",
                      body: JSON.stringify({
                        expectedVersion: item.version,
                        decision: "confirm",
                        artistKind: "credited",
                        artistCredit: draft.artist || "Unknown artist",
                        title: draft.title || "Unknown album",
                      }),
                    });
                    await load();
                  } catch (err) {
                    if (err instanceof ApiError && err.code === "duplicate") {
                      setDuplicateId(item.id);
                      setError("This looks like a record already on your shelf.");
                    } else {
                      setError(err instanceof ApiError ? err.message : "Could not save");
                    }
                  }
                }}
              >
                Confirm
              </Button>
              {duplicateId === item.id ? (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await api(`/api/v1/scan-items/${item.id}/review`, {
                      method: "POST",
                      body: JSON.stringify({
                        expectedVersion: item.version,
                        decision: "confirm",
                        artistKind: "credited",
                        artistCredit: draft.artist || "Unknown artist",
                        title: draft.title || "Unknown album",
                        duplicateDecision: "add_another",
                      }),
                    });
                    setDuplicateId(null);
                    setError(null);
                    await load();
                  }}
                >
                  Add another copy
                </Button>
              ) : null}
              {item.state === "failed" ? (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await api(`/api/v1/scan-items/${item.id}/retry`, {
                      method: "POST",
                      body: JSON.stringify({ expectedVersion: item.version }),
                    });
                    await load();
                  }}
                >
                  Retry recognition
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={async () => {
                  await api(`/api/v1/scan-items/${item.id}/discard`, {
                    method: "POST",
                    body: JSON.stringify({ expectedVersion: item.version }),
                  });
                  await load();
                }}
              >
                Discard
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
