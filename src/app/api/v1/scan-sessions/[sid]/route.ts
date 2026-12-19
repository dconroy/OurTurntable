import { withAuth } from "@/server/route";
import { finishSession, getSession } from "@/server/services/scans";

export async function GET(request: Request, context: { params: Promise<{ sid: string }> }) {
  const { sid } = await context.params;
  return withAuth(request, (auth) => getSession(auth, sid));
}

export async function POST(request: Request, context: { params: Promise<{ sid: string }> }) {
  const { sid } = await context.params;
  return withAuth(request, (auth) => finishSession(auth, sid));
}
