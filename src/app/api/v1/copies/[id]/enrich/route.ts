import { withAuth } from "@/server/route";
import { rpc } from "@/server/rpc";
import { AppError } from "@/core/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withAuth(request, async (auth) => {
    const { data } = await auth.supabase.from("copies").select("household_id").eq("id", id).maybeSingle();
    if (!data) throw new AppError("not_found", "Not found");
    await rpc(auth.supabase, "enqueue_enrichment", {
      p_household_id: data.household_id,
      p_copy_id: id,
    });
    return { ok: true };
  });
}
