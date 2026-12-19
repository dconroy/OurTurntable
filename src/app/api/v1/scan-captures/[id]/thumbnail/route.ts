import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth";
import { jsonError } from "@/server/http";
import { readThumbnail } from "@/server/services/scans";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const auth = await getAuthContext(request);
    const bytes = await readThumbnail(auth, id);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
