import { withAuth } from "@/server/route";
import { getMe } from "@/server/services/account";

export async function GET(request: Request) {
  return withAuth(request, (auth) => getMe(auth));
}
