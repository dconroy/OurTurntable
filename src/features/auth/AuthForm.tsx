"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/client/api";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const form = new FormData(event.currentTarget);
        try {
          await api("/api/v1/auth/sign-in", {
            method: "POST",
            body: JSON.stringify({
              email: form.get("email"),
              password: form.get("password"),
            }),
          });
          router.push("/households");
          router.refresh();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Could not sign in");
        } finally {
          setPending(false);
        }
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      {error ? <p role="alert">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function SignUpForm() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  if (done) {
    return (
      <p>
        Check your email to confirm the account. Local development mail is at{" "}
        <a className="underline" href="http://127.0.0.1:54324">
          Mailpit
        </a>
        .
      </p>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const form = new FormData(event.currentTarget);
        try {
          await api("/api/v1/auth/sign-up", {
            method: "POST",
            body: JSON.stringify({
              email: form.get("email"),
              password: form.get("password"),
              displayName: form.get("displayName"),
            }),
          });
          setDone(true);
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Could not create the account");
        } finally {
          setPending(false);
        }
      }}
    >
      <Field label="Your name" name="displayName" required />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} />
      {error ? <p role="alert">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating…" : "Create account"}
      </Button>
    </form>
  );
}
