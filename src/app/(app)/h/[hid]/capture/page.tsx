import { CaptureScreen } from "@/features/capture/CaptureScreen";
import { features } from "@/core/features";
import { redirect } from "next/navigation";

export default async function CapturePage({ params }: { params: Promise<{ hid: string }> }) {
  const { hid } = await params;
  if (!features.capture()) redirect(`/h/${hid}/add`);
  return <CaptureScreen householdId={hid} />;
}
