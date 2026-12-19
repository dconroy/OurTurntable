import { createHouseholdSchema } from "@/core/contracts";
import { parseOrThrow, readJson } from "@/server/http";
import { withAuth } from "@/server/route";
import { createHousehold } from "@/server/services/account";

export async function POST(request: Request) {
  return withAuth(
    request,
    async (auth) => {
      const body = parseOrThrow(createHouseholdSchema, await readJson(request));
      return createHousehold(auth, body.name);
    },
    { status: 201 },
  );
}
