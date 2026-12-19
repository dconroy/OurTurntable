"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/ui/Wordmark";
import { Button } from "@/ui/Button";
import { api, ApiError } from "@/client/api";

export default function JoinPage() {
  const router = useRouter();
  const [status, setStatus] = useState("Loading invitation…");
  const [household, setHousehold] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    const token = hash.startsWith("#t=") ? hash.slice(3) : "";
    async function run() {
      if (token) {
        await api("/api/v1/invites/pending", {
          method: "POST",
          body: JSON.stringify({ token }),
        });
        history.replaceState(null, "", "/join");
      }
      try {
        const pending = await api<{ preview?: { household_name?: string; status?: string } }>(
          "/api/v1/invites/pending",
        );
        setHousehold(pending.preview?.household_name ?? null);
        setStatus(pending.preview?.status ?? "pending");
      } catch {
        setStatus("invalid");
      }
    }
    void run();
  }, []);

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">Join a household</h1>
      <p className="mt-3 text-muted">
        {household ? `You were invited to ${household}.` : "Checking this invitation…"}
      </p>
      {status === "expired" ? <p>This invitation has expired. Ask for a new link.</p> : null}
      {status === "revoked" ? <p>This invitation was revoked.</p> : null}
      {status === "accepted" ? <p>This invitation was already used.</p> : null}
      {status === "invalid" ? <p>This invitation cannot be used.</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <div className="mt-6 flex flex-col gap-3">
        <Button
          onClick={async () => {
            try {
              const householdRow = await api<{ id: string }>("/api/v1/invites/accept", {
                method: "POST",
                body: JSON.stringify({}),
              });
              router.push(`/h/${householdRow.id}`);
            } catch (err) {
              if (err instanceof ApiError && err.code === "unauthenticated") {
                router.push("/sign-in");
                return;
              }
              setError(err instanceof ApiError ? err.message : "Could not join");
            }
          }}
        >
          Join
        </Button>
        <Button variant="secondary" onClick={() => router.push("/sign-in")}>
          Sign in with the invited email
        </Button>
      </div>
    </main>
  );
}
