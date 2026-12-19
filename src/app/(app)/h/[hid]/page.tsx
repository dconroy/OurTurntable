import { Suspense } from "react";
import { LibraryView } from "@/features/library/LibraryView";
import { getOptionalAuth } from "@/server/auth";
import { redirect } from "next/navigation";

export default async function LibraryPage({ params }: { params: Promise<{ hid: string }> }) {
  const auth = await getOptionalAuth();
  if (!auth) redirect("/sign-in");
  const { hid } = await params;
  const { data } = await auth.supabase.from("households").select("name").eq("id", hid).maybeSingle();
  return (
    <Suspense>
      <LibraryView householdId={hid} householdName={data?.name ?? "Household"} />
    </Suspense>
  );
}
