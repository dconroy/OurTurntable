import { issueInviteSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { issueInvite, listInvites } from "@/server/services/invites";

export async function GET(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(request, (auth) => listInvites(auth, hid));
}

export async function POST(request: Request, context: { params: Promise<{ hid: string }> }) {
  const { hid } = await context.params;
  return withAuth(
    request,
    async (auth) => {
      const body = parseOrThrow(issueInviteSchema, await readJson(request));
      return issueInvite(auth, hid, body.email);
    },
    { status: 201 },
  );
}
