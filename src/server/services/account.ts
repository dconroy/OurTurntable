import { AppError } from "@/core/errors";
import type { AuthContext } from "../auth";
import { queryAsUser } from "../db";
import { rpc } from "../rpc";

export async function getMe(auth: AuthContext) {
  const profiles = await queryAsUser<{ id: string; display_name: string }>(
    auth.userId,
    `select id, display_name from public.profiles where id = $1`,
    [auth.userId],
  );
  const memberships = await queryAsUser<{
    household_id: string;
    role: string;
    joined_at: string;
    households: { id: string; name: string; albumCount: number; covers: string[] } | null;
  }>(
    auth.userId,
    `select m.household_id, m.role, m.joined_at,
            json_build_object('id', h.id, 'name', h.name, 'albumCount', (
              select count(distinct c.album_id) from public.copies c
              where c.household_id = h.id and c.archived_at is null
            ), 'covers', array(
              select a.artwork_ref from public.albums a
              where a.household_id = h.id and a.artwork_ref is not null
                and exists (select 1 from public.copies c where c.household_id = h.id
                  and c.album_id = a.id and c.archived_at is null)
              order by a.created_at desc, a.id limit 3
            )) as households
     from public.memberships m
     join public.households h on h.id = m.household_id
     where m.user_id = $1 order by m.joined_at, m.household_id`,
    [auth.userId],
  );
  const prefs = await queryAsUser<{ last_household_id: string | null }>(
    auth.userId,
    `select last_household_id from public.user_preferences where user_id = $1`,
    [auth.userId],
  );
  const pendingRaw = await rpc<unknown>(auth, "pending_invites_for_me");
  const pending = Array.isArray(pendingRaw) ? pendingRaw : pendingRaw ? [pendingRaw] : [];
  return {
    userId: auth.userId,
    email: auth.email,
    displayName: profiles[0]?.display_name ?? null,
    lastHouseholdId: prefs[0]?.last_household_id ?? null,
    memberships: memberships ?? [],
    pendingInvites: pending ?? [],
  };
}

export async function createHousehold(auth: AuthContext, name: string) {
  return rpc(auth, "create_household", { p_name: name });
}

export async function renameHousehold(auth: AuthContext, householdId: string, name: string) {
  return rpc(auth, "rename_household", {
    p_household_id: householdId,
    p_name: name,
  });
}

export async function setLastHousehold(auth: AuthContext, householdId: string) {
  await rpc(auth, "set_last_household", { p_household_id: householdId });
}

export async function getRevision(auth: AuthContext, householdId: string) {
  const rows = await queryAsUser<{ revision: string | number }>(
    auth.userId,
    `select revision from public.household_revisions where household_id = $1`,
    [householdId],
  );
  if (!rows[0]) throw new AppError("not_found", "Not found");
  return Number(rows[0].revision);
}

export async function listMembers(auth: AuthContext, householdId: string) {
  const membership = await queryAsUser<{ role: string }>(
    auth.userId,
    `select role from public.memberships where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  if (!membership[0]) throw new AppError("not_found", "Not found");
  const members = await queryAsUser(
    auth.userId,
    `select m.user_id, m.role, m.joined_at, json_build_object('display_name', p.display_name) as profiles
     from public.memberships m
     join public.profiles p on p.id = m.user_id
     where m.household_id = $1`,
    [householdId],
  );
  return { role: membership[0].role, members };
}

export async function removeMember(auth: AuthContext, householdId: string, userId: string) {
  await rpc(auth, "remove_member", {
    p_household_id: householdId,
    p_user_id: userId,
  });
}

export async function leaveHousehold(auth: AuthContext, householdId: string) {
  await rpc(auth, "leave_household", { p_household_id: householdId });
}

export async function getHouseholdName(auth: AuthContext, householdId: string) {
  const rows = await queryAsUser<{ name: string }>(
    auth.userId,
    `select name from public.households where id = $1`,
    [householdId],
  );
  return rows[0]?.name ?? null;
}

export async function getMembershipRole(auth: AuthContext, householdId: string) {
  const rows = await queryAsUser<{ role: string }>(
    auth.userId,
    `select role from public.memberships where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  return rows[0]?.role ?? null;
}
