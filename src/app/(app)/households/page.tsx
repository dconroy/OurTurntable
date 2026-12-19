import { redirect } from "next/navigation";
import { getOptionalAuth } from "@/server/auth";
import { getMe } from "@/server/services/account";
import { HouseholdPicker } from "@/features/household/HouseholdPicker";

export default async function HouseholdsPage() {
  const auth = await getOptionalAuth();
  if (!auth) redirect("/sign-in");
  const me = await getMe(auth);
  return (
    <HouseholdPicker
      me={{
        displayName: me.displayName,
        lastHouseholdId: me.lastHouseholdId,
        memberships: me.memberships.map((m) => ({
          household_id: m.household_id,
          role: m.role,
          households: Array.isArray(m.households) ? m.households[0] ?? null : m.households,
        })),
        pendingInvites: (me.pendingInvites as Array<{ invitation_id: string; household_name: string }>) ?? [],
      }}
    />
  );
}
