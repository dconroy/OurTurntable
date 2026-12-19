"use client";

import { useState } from "react";
import { Wordmark } from "@/ui/Wordmark";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { api } from "@/client/api";

export default function ResetPage() {
  const [done, setDone] = useState(false);
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">Reset password</h1>
      {done ? (
        <p className="mt-4">If that email has an account, a reset link is on its way.</p>
      ) : (
        <form
          className="mt-6 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            await api("/api/v1/auth/reset", {
              method: "POST",
              body: JSON.stringify({ email: form.get("email") }),
            });
            setDone(true);
          }}
        >
          <Field label="Email" name="email" type="email" required />
          <Button type="submit" className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </main>
  );
}
