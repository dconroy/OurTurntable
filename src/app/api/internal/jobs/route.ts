import { NextResponse } from "next/server";
import { processAvailableJobs } from "@/server/jobs";
import { getEnv } from "@/server/env";

export async function GET(request: Request) {
  const secret = getEnv().CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: { code: "forbidden", message: "Forbidden", retryable: false } }, { status: 403 });
  }
  const processed = await processAvailableJobs(10);
  return NextResponse.json({ ok: true, processed });
}

export async function POST(request: Request) {
  return GET(request);
}
