import Link from "next/link";
import { Wordmark } from "@/ui/Wordmark";
import { RecordPrint } from "@/ui/RecordPrint";
import { SignInForm } from "@/features/auth/AuthForm";

export default function SignInPage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl items-center gap-16 px-6 py-10 md:grid-cols-2">
      <div className="hidden -rotate-3 md:block">
        <RecordPrint />
      </div>
      <div className="mx-auto w-full max-w-sm">
        <Link href="/" className="inline-flex min-h-11">
          <Wordmark />
        </Link>
        <h1 className="mt-10 font-display text-5xl tracking-tight">Sign in</h1>
        <div className="mt-6">
          <SignInForm />
        </div>
        <p className="mt-4 flex flex-wrap justify-between text-base text-muted">
          <Link
            href="/reset"
            className="inline-flex min-h-11 items-center hover:text-rust"
          >
            Forgot password
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex min-h-11 items-center text-rust hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}
