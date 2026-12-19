"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/ui/Wordmark";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { api } from "@/client/api";
import styles from "./HouseholdPicker.module.css";

type Me = {
  displayName: string | null;
  lastHouseholdId: string | null;
  memberships: Array<{
    household_id: string;
    role: string;
    households: { id: string; name: string; albumCount: number; covers: string[] } | null;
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
    <main className="mx-auto w-full max-w-5xl px-5 pb-16 md:px-10">
      <header className="flex items-center justify-between border-b border-divider py-5">
        <Wordmark />
        <span className={styles.grooves} aria-hidden="true" />
      </header>
      <h1 className={styles.heading}>Your households</h1>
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
      <ul className="mt-6">
        {me.memberships.map((m) => (
          <li key={m.household_id}>
            <button
              className={styles.shelf}
              onClick={async () => {
                try {
                  await api(`/api/v1/households/${m.household_id}`, { method: "POST" });
                  router.push(`/h/${m.household_id}`);
                } catch {
                  setError("Could not open the household. Please try again.");
                }
              }}
            >
              <span className={styles.stack} aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="49" fill="var(--vinyl)" stroke="var(--divider)" />
                  {[26, 31, 36, 41, 46].map(r => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="var(--paper)" opacity=".18" />)}
                  <circle cx="50" cy="50" r="18" fill="var(--signal)" />
                  <circle cx="50" cy="50" r="3" fill="var(--vinyl)" />
                </svg>
                {m.households?.covers.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={`${src}-${i}`} src={src} alt="" referrerPolicy="no-referrer"
                    onError={event => { event.currentTarget.hidden = true; }} />
                ))}
              </span>
              <span className="min-w-0">
                <span className={styles.name}>
                  {m.households?.name ?? "Household"}
                </span>
                <span className="mt-2 block font-mono text-xs uppercase tracking-widest text-muted">
                  {m.households &&
                    `${m.households.albumCount} ${m.households.albumCount === 1 ? "album" : "albums"} · `}
                  {m.role}
                </span>
              </span>
              <span aria-hidden="true" className={styles.open}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12h17m-8-8 8 8-8 8" />
                </svg>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <details
        open={!me.memberships.length}
        className="pt-4"
      >
        <summary className={styles.create}>
          {me.memberships.length
            ? "Create another household"
            : "Create your first household"}
        </summary>
        <form
          className="mt-4 max-w-md space-y-4"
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
