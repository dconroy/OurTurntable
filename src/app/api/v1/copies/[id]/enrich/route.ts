import { after } from "next/server";
import { withAuth } from "@/server/route";
import { rpc } from "@/server/rpc";
import { AppError } from "@/core/errors";
import { getCopyHousehold } from "@/server/services/library";
import { processAvailableJobs } from "@/server/jobs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const data = await getCopyHousehold(auth, id);
    if (!data) throw new AppError("not_found", "Not found");
    await rpc(auth, "enqueue_enrichment", {
      p_household_id: data.household_id,
      p_copy_id: id,
    });
    after(() => processAvailableJobs());
    return { ok: true };
  });
}
