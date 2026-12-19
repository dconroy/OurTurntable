import { NextResponse } from "next/server";
import { toCsv } from "@/core/csv";
import { artistLabel } from "@/core/normalize";
import { getAuthContext } from "@/server/auth";
import { jsonError } from "@/server/http";
import { AppError } from "@/core/errors";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  try {
    const { hid } = await context.params;
    const auth = await getAuthContext(request);
    const { data: membership } = await auth.supabase
      .from("memberships")
      .select("role")
      .eq("household_id", hid)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (!membership) throw new AppError("not_found", "Not found");
    const { data: copies } = await auth.supabase
      .from("copies")
      .select("id, location, notes, acquired_on, archived_at, albums(title, artist_kind, artist_credit, original_year)")
      .eq("household_id", hid)
      .is("archived_at", null);
    const csv = toCsv(
      ["copy_id", "artist", "title", "year", "location", "notes", "acquired_on"],
      (copies ?? []).map((copy) => {
        const album = copy.albums as unknown as {
          title: string;
          artist_kind: "credited" | "various" | "unknown";
          artist_credit: string | null;
          original_year: number | null;
        } | null;
        return [
          copy.id,
          album ? artistLabel(album.artist_kind, album.artist_credit) : "",
          album?.title ?? "",
          album?.original_year ?? "",
          copy.location,
          copy.notes,
          copy.acquired_on,
        ];
      }),
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=ourturntable.csv",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
