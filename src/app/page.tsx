import Link from "next/link";
import { Wordmark } from "@/ui/Wordmark";
import { getOptionalAuth } from "@/server/auth";
import { redirect } from "next/navigation";
import { getMe } from "@/server/services/account";

export default async function HomePage() {
  const auth = await getOptionalAuth();
  if (auth) {
    const me = await getMe(auth);
    if (me.lastHouseholdId) redirect(`/h/${me.lastHouseholdId}`);
    redirect("/households");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-[38px] leading-tight">Your records, together.</h1>
      <p className="mt-3 text-muted">
        Flip through a stack once. Everyone at home can see what you own, find a song, and know
        which record to pull out.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-rust px-4 text-on-rust"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-input-border bg-surface px-4"
        >
          Create account
        </Link>
      </div>
    </main>
  );
}
