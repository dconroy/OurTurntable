import { redirect } from "next/navigation";
import { getOptionalAuth } from "@/server/auth";
import { getMembershipRole } from "@/server/services/account";
import { Navigation } from "@/features/household/Navigation";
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
  const role = await getMembershipRole(auth, hid);
  if (!role) redirect("/households");

  return (
    <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 md:[--library-sticky-top:73px]">
      <Navigation hid={hid} review={features.review()} />
      <div className="mx-auto w-full max-w-7xl px-4 py-5 md:px-8 md:py-8">{children}</div>
    </div>
  );
}
