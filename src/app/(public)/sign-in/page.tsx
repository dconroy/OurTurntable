import Link from "next/link";
import { Wordmark } from "@/ui/Wordmark";
import { SignInForm } from "@/features/auth/AuthForm";

export default function SignInPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">Sign in</h1>
      <div className="mt-6">
        <SignInForm />
      </div>
      <p className="mt-4 text-muted">
        <Link href="/reset" className="underline">
          Forgot password
        </Link>
        {" · "}
        <Link href="/sign-up" className="underline">
          Create account
        </Link>
      </p>
    </main>
  );
}
