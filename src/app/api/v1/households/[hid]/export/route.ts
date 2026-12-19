import { NextResponse } from "next/server";
import { toCsv } from "@/core/csv";
import { artistLabel } from "@/core/normalize";
import { getAuthContext } from "@/server/auth";
import { jsonError } from "@/server/http";
import { AppError } from "@/core/errors";
import { queryAsUser } from "@/server/db";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  try {
    const { hid } = await context.params;
    const auth = await getAuthContext(request);
    const membership = await queryAsUser(
      auth.userId,
      `select role from public.memberships where household_id = $1 and user_id = $2`,
      [hid, auth.userId],
    );
    if (!membership[0]) throw new AppError("not_found", "Not found");
    const copies = await queryAsUser<{
      id: string;
      location: string | null;
      notes: string | null;
      acquired_on: string | null;
      albums: {
        title: string;
        artist_kind: "credited" | "various" | "unknown";
        artist_credit: string | null;
        original_year: number | null;
      } | null;
    }>(
      auth.userId,
      `select c.id, c.location, c.notes, c.acquired_on,
              json_build_object(
                'title', a.title,
                'artist_kind', a.artist_kind,
                'artist_credit', a.artist_credit,
                'original_year', a.original_year
              ) as albums
       from public.copies c
       join public.albums a on a.id = c.album_id
       where c.household_id = $1 and c.archived_at is null`,
      [hid],
    );
    const csv = toCsv(
      ["copy_id", "artist", "title", "year", "location", "notes", "acquired_on"],
      copies.map((copy) => {
        const album = copy.albums;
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
