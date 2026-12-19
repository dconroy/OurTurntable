import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalAuth } from "@/server/auth";
import { Wordmark } from "@/ui/Wordmark";
import { features } from "@/core/features";

export default async function HouseholdLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ hid: string }>;
}) {
  const auth = await getOptionalAuth();
  if (!auth) redirect("/sign-in");
  const { hid } = await params;
  const { data } = await auth.supabase
    .from("memberships")
    .select("role")
    .eq("household_id", hid)
    .eq("user_id", auth.userId)
    .maybeSingle();
  if (!data) redirect("/households");

  const items = [
    { href: `/h/${hid}`, label: "Library" },
    { href: `/h/${hid}/add`, label: "Add" },
    ...(features.review() ? [{ href: `/h/${hid}/review`, label: "Review" }] : []),
    { href: `/h/${hid}/household`, label: "Household" },
  ];

  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <header className="sticky top-0 z-10 hidden border-b border-divider bg-bg/95 px-4 py-3 md:block">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href={`/h/${hid}`}>
            <Wordmark compact />
          </Link>
          <nav className="flex gap-4">
            {items.map((item) => (
              <Link key={item.href} href={item.href} className="min-h-11 inline-flex items-center">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl px-4 py-4">{children}</div>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-divider bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex min-h-11 items-center justify-center text-[15px]">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
