import { Suspense } from "react";
import { LibraryView } from "@/features/library/LibraryView";
import { getOptionalAuth } from "@/server/auth";
import { getHouseholdName } from "@/server/services/account";
import { redirect } from "next/navigation";

export default async function LibraryPage({ params }: { params: Promise<{ hid: string }> }) {
  const auth = await getOptionalAuth();
  if (!auth) redirect("/sign-in");
  const { hid } = await params;
  const name = await getHouseholdName(auth, hid);
  return (
    <Suspense>
      <LibraryView householdId={hid} householdName={name ?? "Household"} />
    </Suspense>
  );
}
