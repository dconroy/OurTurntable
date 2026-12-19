import { describe, expect, it } from "vitest";
import { createConfirmedUser } from "../../src/server/accounts";
import { queryAsUser, rpcAsUser } from "../../src/server/db";

describe("invitations", () => {
  it("lets the invited account join once and rejects a different account", async () => {
    const stamp = Date.now();
    const ownerId = await createConfirmedUser(`invite-owner-${stamp}@example.com`, "password12", "Owner");
    const guestEmail = `invite-guest-${stamp}@example.com`;
    const guestId = await createConfirmedUser(guestEmail, "password12", "Guest");
    const strangerId = await createConfirmedUser(`invite-stranger-${stamp}@example.com`, "password12", "Stranger");

    const household = await rpcAsUser<{ id: string }>(ownerId, "create_household", { p_name: "Invite shelf" });
    const issued = await rpcAsUser<{ token: string } | Array<{ token: string }>>(ownerId, "issue_invite", {
      p_household_id: household.id,
      p_email: guestEmail,
    });
    const token = Array.isArray(issued) ? issued[0]?.token : issued.token;
    expect(token).toBeTruthy();

    await expect(rpcAsUser(strangerId, "accept_invite", { p_token: token! })).rejects.toBeTruthy();

    await Promise.all([
      rpcAsUser(guestId, "accept_invite", { p_token: token! }),
      rpcAsUser(guestId, "accept_invite", { p_token: token! }),
    ]);

    const memberships = await queryAsUser(
      guestId,
      `select household_id from public.memberships where household_id = $1 and user_id = $2`,
      [household.id, guestId],
    );
    expect(memberships).toHaveLength(1);
  });
});
