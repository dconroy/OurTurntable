import { HouseholdPanel } from "@/features/household/HouseholdPanel";

export default async function HouseholdPage({ params }: { params: Promise<{ hid: string }> }) {
  const { hid } = await params;
  return <HouseholdPanel householdId={hid} />;
}
