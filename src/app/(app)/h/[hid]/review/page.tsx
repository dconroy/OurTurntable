import { ReviewQueue } from "@/features/review/ReviewQueue";
import { features } from "@/core/features";
import { redirect } from "next/navigation";

export default async function ReviewPage({ params }: { params: Promise<{ hid: string }> }) {
  const { hid } = await params;
  if (!features.review()) redirect(`/h/${hid}`);
  return (
    <div>
      <h1 className="font-display text-3xl">Review</h1>
      <p className="mt-2 text-muted">Photos expire after seven days. Confirm a match before saving.</p>
      <div className="mt-4">
        <ReviewQueue householdId={hid} />
      </div>
    </div>
  );
}
