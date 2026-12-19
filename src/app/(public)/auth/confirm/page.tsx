"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { Wordmark } from "@/ui/Wordmark";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { api, ApiError } from "@/client/api";

function ConfirmInner() {
  const params = useSearchParams();
  const router = useRouter();
  const tokenHash = params.get("token_hash") ?? "";
  const type = (params.get("type") ?? "email") as "email" | "recovery";
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">
        {type === "recovery" ? "Choose a new password" : "Confirm your email"}
      </h1>
      {type !== "recovery" || !verified ? (
        <div className="mt-6 space-y-4">
          <p>Press the button to continue. This prevents email scanners from using the link.</p>
          {error ? <p role="alert">{error}</p> : null}
          <Button
            className="w-full"
            onClick={async () => {
              try {
                await api("/api/v1/auth/confirm", {
                  method: "POST",
                  body: JSON.stringify({ tokenHash, type }),
                });
                if (type === "recovery") setVerified(true);
                else router.push("/households");
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "This link cannot be used");
              }
            }}
          >
            Continue
          </Button>
        </div>
      ) : (
        <form
          className="mt-6 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            await api("/api/v1/auth/password", {
              method: "POST",
              body: JSON.stringify({ password: form.get("password") }),
            });
            router.push("/households");
          }}
        >
          <Field label="New password" name="password" type="password" minLength={8} required />
          <Button type="submit" className="w-full">
            Save password
          </Button>
        </form>
      )}
    </main>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense>
      <ConfirmInner />
    </Suspense>
  );
}
