"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/ui/Wordmark";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { api } from "@/client/api";

type Me = {
  displayName: string | null;
  lastHouseholdId: string | null;
  memberships: Array<{
    household_id: string;
    role: string;
    households: { id: string; name: string; albumCount: number } | null;
  }>;
  pendingInvites: Array<{ invitation_id: string; household_name: string }>;
};

export function HouseholdPicker({ me }: { me: Me }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteReady, setInviteReady] = useState(false);

  useEffect(() => {
    void api<{ tokenPresent?: boolean }>("/api/v1/invites/pending")
      .then((result) => setInviteReady(Boolean(result.tokenPresent)))
      .catch(() => setInviteReady(false));
  }, []);

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">Your households</h1>
      {inviteReady ? (
        <Button
          className="mt-6 w-full"
          onClick={async () => {
            const household = await api<{ id: string }>("/api/v1/invites/accept", {
              method: "POST",
              body: JSON.stringify({}),
            });
            router.push(`/h/${household.id}`);
          }}
        >
          Join invited household
        </Button>
      ) : null}
      {me.pendingInvites.length ? (
        <section className="mt-6 space-y-2">
          <h2 className="text-muted">Pending invitations</h2>
          {me.pendingInvites.map((invite) => (
            <p key={invite.invitation_id}>
              {invite.household_name} — open the invite link to join.
            </p>
          ))}
        </section>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <ul className="mt-6 space-y-2">
        {me.memberships.map((m) => (
          <li key={m.household_id}>
            <button
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-divider bg-surface p-5 text-left hover:border-rust"
              onClick={async () => {
                try {
                  await api(`/api/v1/households/${m.household_id}`, { method: "POST" });
                  router.push(`/h/${m.household_id}`);
                } catch {
                  setError("Could not open the household. Please try again.");
                }
              }}
            >
              <span className="min-w-0">
                <span className="block font-display text-2xl wrap-anywhere">
                  {m.households?.name ?? "Household"}
                </span>
                <span className="text-sm text-muted">
                  {m.households &&
                    `${m.households.albumCount} ${m.households.albumCount === 1 ? "album" : "albums"} · `}
                  {m.role}
                </span>
              </span>
              <span aria-hidden="true" className="text-2xl text-rust">
                →
              </span>
            </button>
          </li>
        ))}
      </ul>
      <details
        open={!me.memberships.length}
        className="mt-8 border-t border-divider pt-4"
      >
        <summary className="min-h-11 cursor-pointer py-2 text-rust">
          {me.memberships.length
            ? "Create another household"
            : "Create your first household"}
        </summary>
        <form
          className="mt-4 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            setError(null);
            const form = new FormData(event.currentTarget);
            try {
              const household = await api<{ id: string }>("/api/v1/households", {
                method: "POST",
                body: JSON.stringify({ name: form.get("name") }),
              });
              router.push(`/h/${household.id}/add`);
            } catch {
              setError("Could not create the household");
              setPending(false);
            }
          }}
        >
          <Field
            label="Name your library"
            name="name"
            defaultValue={
              me.memberships.length
                ? ""
                : me.displayName
                  ? `${me.displayName}'s records`
                  : "Our records"
            }
            required
          />
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Creating…" : "Create household"}
          </Button>
        </form>
      </details>
    </main>
  );
}
