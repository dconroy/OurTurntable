import { AppError } from "@/core/errors";
import type { AuthContext } from "../auth";
import { rpc } from "../rpc";

export async function getMe(auth: AuthContext) {
  const { data: profile } = await auth.supabase
    .from("profiles")
    .select("id, display_name")
    .eq("id", auth.userId)
    .maybeSingle();
  const { data: memberships } = await auth.supabase
    .from("memberships")
    .select("household_id, role, joined_at, households(id, name)")
    .eq("user_id", auth.userId);
  const { data: prefs } = await auth.supabase
    .from("user_preferences")
    .select("last_household_id")
    .eq("user_id", auth.userId)
    .maybeSingle();
  const pending = await rpc<unknown[]>(auth.supabase, "pending_invites_for_me");
  return {
    userId: auth.userId,
    email: auth.email,
    displayName: profile?.display_name ?? null,
    lastHouseholdId: prefs?.last_household_id ?? null,
    memberships: memberships ?? [],
    pendingInvites: pending ?? [],
  };
}

export async function createHousehold(auth: AuthContext, name: string) {
  return rpc(auth.supabase, "create_household", { p_name: name });
}

export async function renameHousehold(auth: AuthContext, householdId: string, name: string) {
  return rpc(auth.supabase, "rename_household", {
    p_household_id: householdId,
    p_name: name,
  });
}

export async function setLastHousehold(auth: AuthContext, householdId: string) {
  await rpc(auth.supabase, "set_last_household", { p_household_id: householdId });
}

export async function getRevision(auth: AuthContext, householdId: string) {
  const { data, error } = await auth.supabase
    .from("household_revisions")
    .select("revision")
    .eq("household_id", householdId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("not_found", "Not found");
  return data.revision;
}

export async function listMembers(auth: AuthContext, householdId: string) {
  const { data: membership } = await auth.supabase
    .from("memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", auth.userId)
    .maybeSingle();
  if (!membership) throw new AppError("not_found", "Not found");
  const { data, error } = await auth.supabase
    .from("memberships")
    .select("user_id, role, joined_at, profiles(display_name)")
    .eq("household_id", householdId);
  if (error) throw error;
  return { role: membership.role, members: data ?? [] };
}

export async function removeMember(auth: AuthContext, householdId: string, userId: string) {
  await rpc(auth.supabase, "remove_member", {
    p_household_id: householdId,
    p_user_id: userId,
  });
}

export async function leaveHousehold(auth: AuthContext, householdId: string) {
  await rpc(auth.supabase, "leave_household", { p_household_id: householdId });
}
