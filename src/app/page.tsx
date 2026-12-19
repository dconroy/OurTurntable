import Link from "next/link";
import { Wordmark } from "@/ui/Wordmark";
import { RecordPrint } from "@/ui/RecordPrint";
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
    <main className="mx-auto grid min-h-dvh w-full max-w-6xl content-center items-center gap-10 px-6 py-10 md:grid-cols-2 md:gap-16">
      <div>
        <Wordmark />
        <h1 className="mt-12 font-display text-[clamp(3rem,7vw,6rem)] leading-[0.98] tracking-tight">
          Your records,
          <br />
          <em className="text-rust">together.</em>
        </h1>
        <p className="mt-3 text-muted">
          Flip through a stack once. Everyone at home can see what you own, find a song,
          and know which record to pull out.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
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
      </div>
      <div className="mx-auto w-full max-w-sm rotate-3 md:max-w-lg">
        <RecordPrint />
      </div>
    </main>
  );
}
