import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/core/errors";
import type { AuthContext } from "../auth";
import { queryAsUser } from "../db";
import { rpc } from "../rpc";
import { getEnv } from "../env";

export const INVITE_COOKIE = "__Host-invite";

export function inviteCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 30,
  };
}

export async function listInvites(auth: AuthContext, householdId: string) {
  const membership = await queryAsUser<{ role: string }>(
    auth.userId,
    `select role from public.memberships where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  if (!membership[0]) throw new AppError("not_found", "Not found");
  if (membership[0].role !== "owner") throw new AppError("forbidden", "Only the owner can view invitations");
  return queryAsUser(
    auth.userId,
    `select id, normalized_email, created_at, expires_at, accepted_at, revoked_at
     from public.invitations
     where household_id = $1
     order by created_at desc`,
    [householdId],
  );
}

export async function issueInvite(auth: AuthContext, householdId: string, email: string) {
  const rows = await rpc<Array<{ invitation_id: string; token: string; expires_at: string }> | { invitation_id: string; token: string; expires_at: string }>(
    auth,
    "issue_invite",
    { p_household_id: householdId, p_email: email },
  );
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) throw new AppError("internal", "Could not create invitation");
  const url = `${getEnv().APP_URL}/join#t=${row.token}`;
  return { ...row, url };
}

export async function rotateInvite(auth: AuthContext, invitationId: string) {
  const rows = await rpc<Array<{ invitation_id: string; token: string; expires_at: string }> | { invitation_id: string; token: string; expires_at: string }>(
    auth,
    "rotate_invite",
    { p_invitation_id: invitationId },
  );
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) throw new AppError("internal", "Could not rotate invitation");
  return { ...row, url: `${getEnv().APP_URL}/join#t=${row.token}` };
}

export async function revokeInvite(auth: AuthContext, invitationId: string) {
  await rpc(auth, "revoke_invite", { p_invitation_id: invitationId });
}

export async function previewInvite(auth: AuthContext | null, token: string) {
  if (!auth) {
    throw new AppError("unauthenticated", "Sign in required");
  }
  const rows = await rpc<Array<{ household_name: string; status: string }> | { household_name: string; status: string }>(
    auth,
    "preview_invite",
    { p_token: token },
  );
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function acceptInvite(auth: AuthContext, token: string) {
  return rpc(auth, "accept_invite", { p_token: token });
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}
