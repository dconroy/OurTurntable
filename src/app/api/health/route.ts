import { NextResponse } from "next/server";
import { createServiceClient } from "@/server/supabase";

export async function GET() {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("households").select("id").limit(1);
    if (error && error.code !== "PGRST116") {
      // empty table is fine; connection errors are not
      if (error.message?.toLowerCase().includes("fetch")) {
        return NextResponse.json({ ok: false }, { status: 503 });
      }
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
