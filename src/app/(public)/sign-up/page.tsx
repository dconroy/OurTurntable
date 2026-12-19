import Link from "next/link";
import { Wordmark } from "@/ui/Wordmark";
import { SignUpForm } from "@/features/auth/AuthForm";

export default function SignUpPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl">Create account</h1>
      <div className="mt-6">
        <SignUpForm />
      </div>
      <p className="mt-4">
        <Link href="/sign-in" className="underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
