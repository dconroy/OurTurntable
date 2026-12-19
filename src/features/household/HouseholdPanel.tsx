"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { features } from "@/core/features";

export function HouseholdPanel({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [members, setMembers] = useState<{
    role: string;
    members: Array<{ user_id: string; role: string; profiles: { display_name: string } | null }>;
  } | null>(null);
  const [invites, setInvites] = useState<
    Array<{
      id: string;
      normalized_email: string;
      expires_at: string;
      accepted_at: string | null;
      revoked_at: string | null;
    }>
  >([]);
  const [link, setLink] = useState<string | null>(null);
  const [archived, setArchived] = useState<Array<{ id: string; version: number; albums: { title: string } | null }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");

  async function load() {
    try {
      const m = await api<typeof members>(`/api/v1/households/${householdId}/members`);
      setMembers(m);
      if (m?.role === "owner") {
        setInvites(await api(`/api/v1/households/${householdId}/invites`));
      }
      setArchived(await api(`/api/v1/households/${householdId}/archived`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this household");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId]);

  if (error) return <p role="alert">{error}</p>;
  if (!members) return <p>Loading…</p>;

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Household</h1>
      {members?.role === "owner" ? (
        <form
          className="space-y-2"
          onSubmit={async (event) => {
            event.preventDefault();
            await api(`/api/v1/households/${householdId}`, {
              method: "PATCH",
              body: JSON.stringify({ name }),
            });
            await load();
          }}
        >
          <Field label="Household name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="secondary">
            Rename household
          </Button>
        </form>
      ) : null}

      <section>
        <h2 className="font-display text-2xl">Members</h2>
        <ul className="mt-2 space-y-2">
          {members?.members.map((member) => (
            <li key={member.user_id} className="flex items-center justify-between gap-2">
              <span>{member.profiles?.display_name ?? "Member"}</span>
              <span className="flex items-center gap-2">
                <span className="text-muted">{member.role}</span>
                {members.role === "owner" && member.role !== "owner" ? (
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      await api(`/api/v1/households/${householdId}/members/${member.user_id}`, {
                        method: "DELETE",
                      });
                      await load();
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {members?.role === "owner" ? (
        <section className="space-y-3">
          <h2 className="font-display text-2xl">Invite someone</h2>
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await api<{ url: string }>(`/api/v1/households/${householdId}/invites`, {
                method: "POST",
                body: JSON.stringify({ email: form.get("email") }),
              });
              setLink(result.url);
              await load();
            }}
          >
            <Field label="Email" name="email" type="email" required />
            <Button type="submit">Create invite link</Button>
          </form>
          {link ? (
            <div className="space-y-2">
              <p className="break-all">{link}</p>
              <Button
                variant="secondary"
                onClick={async () => {
                  if (navigator.share) await navigator.share({ title: "Our Turntable", url: link });
                  else await navigator.clipboard.writeText(link);
                }}
              >
                Share or copy link
              </Button>
            </div>
          ) : null}
          <ul className="space-y-2">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-2">
                <span>
                  {invite.normalized_email}{" "}
                  {invite.revoked_at ? "revoked" : invite.accepted_at ? "accepted" : "pending"}
                </span>
                {!invite.accepted_at && !invite.revoked_at ? (
                  <span className="flex gap-2">
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        const result = await api<{ url: string }>(`/api/v1/invites/${invite.id}`, {
                          method: "POST",
                        });
                        setLink(result.url);
                        await load();
                      }}
                    >
                      New link
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        await api(`/api/v1/invites/${invite.id}`, { method: "DELETE" });
                        await load();
                      }}
                    >
                      Revoke
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Button
          variant="secondary"
          onClick={async () => {
            await api(`/api/v1/households/${householdId}/leave`, { method: "POST" });
            router.push("/households");
          }}
        >
          Leave household
        </Button>
      )}

      <section>
        <h2 className="font-display text-2xl">Archived copies</h2>
        <ul className="mt-2 space-y-2">
          {archived.map((copy) => (
            <li key={copy.id} className="flex justify-between">
              <span>{copy.albums?.title ?? "Copy"}</span>
              <Button
                variant="ghost"
                onClick={async () => {
                  await api(`/api/v1/copies/${copy.id}/restore`, {
                    method: "POST",
                    body: JSON.stringify({ expectedVersion: copy.version }),
                  });
                  await load();
                }}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {features.randomPick() ? (
        <Button
          variant="secondary"
          onClick={async () => {
            const album = await api<{ id: string } | null>(`/api/v1/households/${householdId}/random`);
            if (album?.id) router.push(`/h/${householdId}/albums/${album.id}`);
          }}
        >
          What should we play?
        </Button>
      ) : null}

      {features.exportCsv() ? (
        <a className="block min-h-11 underline" href={`/api/v1/households/${householdId}/export`}>
          Export CSV
        </a>
      ) : null}

      <Button
        variant="secondary"
        onClick={async () => {
          await api("/api/v1/auth/sign-out", { method: "POST" });
          router.push("/");
          router.refresh();
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
