-- On Rotation foundation: schemas, helpers, households, memberships, invitations.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to postgres, service_role;

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create or replace function private.norm(t text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      lower(extensions.unaccent('extensions.unaccent'::regdictionary, t)),
      '\s+',
      ' ',
      'g'
    )
  )
$$;

create or replace function private.raise_app(p_code text, p_message text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  raise exception '%', p_message using errcode = 'P0001', detail = p_code;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  version integer not null default 1
);

create table public.memberships (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create unique index memberships_one_owner
  on public.memberships (household_id)
  where role = 'owner';

create index memberships_user_household on public.memberships (user_id, household_id);

create table public.membership_events (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid,
  actor_id uuid,
  kind text not null check (kind in ('created', 'joined', 'left', 'removed')),
  at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_household_id uuid,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences
  add constraint user_preferences_last_membership
  foreign key (last_household_id, user_id)
  references public.memberships (household_id, user_id)
  on delete set null (last_household_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  normalized_email text not null check (normalized_email = lower(btrim(normalized_email))),
  token_digest bytea not null unique check (octet_length(token_digest) = 32),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  check (num_nonnulls(accepted_at, revoked_at) <= 1)
);

create unique index invitations_one_pending
  on public.invitations (household_id, normalized_email)
  where accepted_at is null and revoked_at is null;

create table public.household_revisions (
  household_id uuid primary key references public.households (id) on delete cascade,
  revision bigint not null default 1
);

create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

create or replace function private.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id
  from public.memberships
  where user_id = (select auth.uid())
$$;

create or replace function private.require_member(p_household_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  if not exists (
    select 1 from public.memberships
    where household_id = p_household_id and user_id = auth.uid()
  ) then
    perform private.raise_app('not_found', 'Not found');
  end if;
end;
$$;

create or replace function private.require_owner(p_household_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_member(p_household_id);
  if not exists (
    select 1 from public.memberships
    where household_id = p_household_id
      and user_id = auth.uid()
      and role = 'owner'
  ) then
    perform private.raise_app('forbidden', 'Only the household owner can do that');
  end if;
end;
$$;

create or replace function private.bump_revision(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.household_revisions (household_id, revision)
  values (p_household_id, 1)
  on conflict (household_id)
  do update set revision = public.household_revisions.revision + 1;
end;
$$;

create or replace function private.touch_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hid uuid;
begin
  hid := coalesce(new.household_id, old.household_id);
  if hid is not null then
    perform private.bump_revision(hid);
  end if;
  return coalesce(new, old);
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  name text;
begin
  name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if name is null then
    name := split_part(new.email, '@', 1);
  end if;
  insert into public.profiles (id, display_name)
  values (new.id, left(name, 60))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.rate_limit(p_key text, p_limit integer, p_window interval)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
begin
  insert into private.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set count = case
      when r.window_start + p_window < now() then 1
      else r.count + 1
    end,
    window_start = case
      when r.window_start + p_window < now() then now()
      else r.window_start
    end
  returning count into current_count;

  if current_count > p_limit then
    perform private.raise_app('rate_limited', 'Too many attempts. Try again later.');
  end if;
end;
$$;

create trigger memberships_revision
  after insert or update or delete on public.memberships
  for each row execute function private.touch_revision();

create trigger invitations_revision
  after insert or update or delete on public.invitations
  for each row execute function private.touch_revision();

create trigger households_revision
  after update on public.households
  for each row execute function private.touch_revision();

-- RLS
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.memberships enable row level security;
alter table public.membership_events enable row level security;
alter table public.user_preferences enable row level security;
alter table public.invitations enable row level security;
alter table public.household_revisions enable row level security;

revoke all on public.profiles, public.households, public.memberships,
  public.membership_events, public.user_preferences, public.invitations,
  public.household_revisions from public, anon, authenticated;

grant select on public.profiles, public.households, public.memberships,
  public.membership_events, public.user_preferences, public.household_revisions
  to authenticated;

grant select (
  id, household_id, normalized_email, created_by, created_at, expires_at,
  accepted_at, accepted_by, revoked_at, revoked_by
) on public.invitations to authenticated;

create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or id in (
      select m.user_id from public.memberships m
      where m.household_id in (select private.my_household_ids())
    )
  );

create policy households_select on public.households
  for select to authenticated
  using (id in (select private.my_household_ids()));

create policy memberships_select on public.memberships
  for select to authenticated
  using (household_id in (select private.my_household_ids()));

create policy membership_events_select on public.membership_events
  for select to authenticated
  using (household_id in (select private.my_household_ids()));

create policy user_preferences_select on public.user_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy invitations_select on public.invitations
  for select to authenticated
  using (
    household_id in (
      select household_id from public.memberships
      where user_id = (select auth.uid()) and role = 'owner'
    )
  );

create policy household_revisions_select on public.household_revisions
  for select to authenticated
  using (household_id in (select private.my_household_ids()));

grant execute on function private.my_household_ids() to authenticated, service_role;
grant execute on function private.norm(text) to authenticated, service_role;

-- RPCs
create or replace function public.create_household(p_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  rec public.households;
begin
  if uid is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    perform private.raise_app('invalid_input', 'Enter a household name');
  end if;

  insert into public.households (name, created_by)
  values (btrim(p_name), uid)
  returning * into rec;

  insert into public.memberships (household_id, user_id, role)
  values (rec.id, uid, 'owner');

  insert into public.membership_events (household_id, user_id, actor_id, kind)
  values (rec.id, uid, uid, 'created');

  insert into public.household_revisions (household_id, revision)
  values (rec.id, 1);

  update public.user_preferences
    set last_household_id = rec.id, updated_at = now()
    where user_id = uid;

  return rec;
end;
$$;

create or replace function public.rename_household(p_household_id uuid, p_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.households;
begin
  perform private.require_owner(p_household_id);
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    perform private.raise_app('invalid_input', 'Enter a household name');
  end if;
  update public.households
    set name = btrim(p_name), version = version + 1
    where id = p_household_id
    returning * into rec;
  return rec;
end;
$$;

create or replace function public.set_last_household(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_member(p_household_id);
  update public.user_preferences
    set last_household_id = p_household_id, updated_at = now()
    where user_id = auth.uid();
end;
$$;

create or replace function public.issue_invite(p_household_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  email text := lower(btrim(p_email));
  raw bytea;
  tok text;
  inv public.invitations;
  pending_count integer;
begin
  perform private.require_owner(p_household_id);
  perform private.rate_limit('invite-issue:' || p_household_id::text, 20, interval '1 day');

  if email is null or email !~ '^[^@]+@[^@]+\.[^@]+$' then
    perform private.raise_app('invalid_input', 'Enter a valid email address');
  end if;

  select count(*) into pending_count
  from public.invitations
  where household_id = p_household_id
    and accepted_at is null
    and revoked_at is null
    and expires_at > now();
  if pending_count >= 10 then
    perform private.raise_app('rate_limited', 'Too many pending invitations');
  end if;

  update public.invitations
    set revoked_at = now(), revoked_by = uid
    where household_id = p_household_id
      and normalized_email = email
      and accepted_at is null
      and revoked_at is null;

  raw := extensions.gen_random_bytes(32);
  tok := rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=');

  insert into public.invitations (
    household_id, normalized_email, token_digest, created_by, expires_at
  ) values (
    p_household_id, email, extensions.digest(raw, 'sha256'), uid, now() + interval '72 hours'
  ) returning * into inv;

  invitation_id := inv.id;
  token := tok;
  expires_at := inv.expires_at;
  return next;
end;
$$;

create or replace function public.rotate_invite(p_invitation_id uuid)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitations;
  raw bytea;
  tok text;
begin
  select * into inv from public.invitations where id = p_invitation_id;
  if inv.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_owner(inv.household_id);
  if inv.accepted_at is not null or inv.revoked_at is not null then
    perform private.raise_app('invite_invalid', 'This invitation can no longer be used');
  end if;

  raw := extensions.gen_random_bytes(32);
  tok := rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=');
  update public.invitations
    set token_digest = extensions.digest(raw, 'sha256'),
        expires_at = now() + interval '72 hours'
    where id = inv.id
    returning * into inv;

  invitation_id := inv.id;
  token := tok;
  expires_at := inv.expires_at;
  return next;
end;
$$;

create or replace function public.revoke_invite(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitations;
begin
  select * into inv from public.invitations where id = p_invitation_id;
  if inv.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_owner(inv.household_id);
  if inv.accepted_at is not null then
    perform private.raise_app('invite_replayed', 'This invitation was already accepted');
  end if;
  update public.invitations
    set revoked_at = now(), revoked_by = auth.uid()
    where id = inv.id and revoked_at is null;
end;
$$;

create or replace function public.preview_invite(p_token text)
returns table (household_name text, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw bytea;
  inv public.invitations;
  hh public.households;
begin
  begin
    raw := decode(translate(p_token, '-_', '+/') || repeat('=', (4 - length(p_token) % 4) % 4), 'base64');
  exception when others then
    household_name := null;
    status := 'invalid';
    return next;
    return;
  end;

  select * into inv
  from public.invitations
  where token_digest = extensions.digest(raw, 'sha256');

  if inv.id is null then
    status := 'invalid';
    return next;
    return;
  end if;

  select * into hh from public.households where id = inv.household_id;
  household_name := hh.name;

  if inv.revoked_at is not null then
    status := 'revoked';
  elsif inv.accepted_at is not null then
    status := 'accepted';
  elsif inv.expires_at <= now() then
    status := 'expired';
  else
    status := 'pending';
  end if;
  return next;
end;
$$;

create or replace function public.accept_invite(p_token text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  raw bytea;
  inv public.invitations;
  hh public.households;
  verified_email text;
  confirmed timestamptz;
begin
  if uid is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  perform private.rate_limit('invite-accept:' || uid::text, 20, interval '1 hour');

  begin
    raw := decode(translate(p_token, '-_', '+/') || repeat('=', (4 - length(p_token) % 4) % 4), 'base64');
  exception when others then
    perform private.raise_app('invite_invalid', 'This invitation cannot be used');
  end;

  select * into inv
  from public.invitations
  where token_digest = extensions.digest(raw, 'sha256')
  for update;

  if inv.id is null then
    perform private.raise_app('invite_invalid', 'This invitation cannot be used');
  end if;
  if inv.revoked_at is not null then
    perform private.raise_app('invite_revoked', 'This invitation was revoked');
  end if;
  if inv.accepted_at is not null then
    if inv.accepted_by = uid then
      select * into hh from public.households where id = inv.household_id;
      return hh;
    end if;
    perform private.raise_app('invite_replayed', 'This invitation was already accepted');
  end if;
  if inv.expires_at <= now() then
    perform private.raise_app('invite_expired', 'This invitation has expired');
  end if;

  select email, email_confirmed_at into verified_email, confirmed
  from auth.users where id = uid;
  if confirmed is null then
    perform private.raise_app('email_unverified', 'Confirm your email before joining');
  end if;
  if lower(btrim(verified_email)) <> inv.normalized_email then
    perform private.raise_app('invite_wrong_account', 'Sign in with the invited email address');
  end if;

  insert into public.memberships (household_id, user_id, role)
  values (inv.household_id, uid, 'member')
  on conflict do nothing;

  update public.invitations
    set accepted_at = now(), accepted_by = uid
    where id = inv.id;

  insert into public.membership_events (household_id, user_id, actor_id, kind)
  values (inv.household_id, uid, uid, 'joined');

  update public.user_preferences
    set last_household_id = inv.household_id, updated_at = now()
    where user_id = uid;

  select * into hh from public.households where id = inv.household_id;
  return hh;
end;
$$;

create or replace function public.pending_invites_for_me()
returns table (
  invitation_id uuid,
  household_id uuid,
  household_name text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  verified_email text;
  confirmed timestamptz;
begin
  if uid is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  select email, email_confirmed_at into verified_email, confirmed
  from auth.users where id = uid;
  if confirmed is null then
    return;
  end if;
  return query
    select i.id, i.household_id, h.name, i.expires_at
    from public.invitations i
    join public.households h on h.id = i.household_id
    where i.normalized_email = lower(btrim(verified_email))
      and i.accepted_at is null
      and i.revoked_at is null
      and i.expires_at > now();
end;
$$;

create or replace function public.remove_member(p_household_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_owner(p_household_id);
  if p_user_id = auth.uid() then
    perform private.raise_app('forbidden', 'The owner cannot remove themselves');
  end if;
  if not exists (
    select 1 from public.memberships
    where household_id = p_household_id and user_id = p_user_id
  ) then
    perform private.raise_app('not_found', 'Not found');
  end if;
  delete from public.memberships
    where household_id = p_household_id and user_id = p_user_id;
  insert into public.membership_events (household_id, user_id, actor_id, kind)
  values (p_household_id, p_user_id, auth.uid(), 'removed');
end;
$$;

create or replace function public.leave_household(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_role text;
begin
  perform private.require_member(p_household_id);
  select role into member_role
  from public.memberships
  where household_id = p_household_id and user_id = auth.uid();
  if member_role = 'owner' then
    perform private.raise_app('owner_cannot_leave', 'The owner cannot leave this household');
  end if;
  delete from public.memberships
    where household_id = p_household_id and user_id = auth.uid();
  insert into public.membership_events (household_id, user_id, actor_id, kind)
  values (p_household_id, auth.uid(), auth.uid(), 'left');
end;
$$;

create or replace function public.update_display_name(p_display_name text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.profiles;
begin
  if auth.uid() is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  if p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 60 then
    perform private.raise_app('invalid_input', 'Enter a display name');
  end if;
  update public.profiles
    set display_name = btrim(p_display_name)
    where id = auth.uid()
    returning * into rec;
  return rec;
end;
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.rename_household(uuid, text) from public, anon;
revoke all on function public.set_last_household(uuid) from public, anon;
revoke all on function public.issue_invite(uuid, text) from public, anon;
revoke all on function public.rotate_invite(uuid) from public, anon;
revoke all on function public.revoke_invite(uuid) from public, anon;
revoke all on function public.preview_invite(text) from public, anon;
revoke all on function public.accept_invite(text) from public, anon;
revoke all on function public.pending_invites_for_me() from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.leave_household(uuid) from public, anon;
revoke all on function public.update_display_name(text) from public, anon;

grant execute on function public.create_household(text) to authenticated;
grant execute on function public.rename_household(uuid, text) to authenticated;
grant execute on function public.set_last_household(uuid) to authenticated;
grant execute on function public.issue_invite(uuid, text) to authenticated;
grant execute on function public.rotate_invite(uuid) to authenticated;
grant execute on function public.revoke_invite(uuid) to authenticated;
grant execute on function public.preview_invite(text) to anon, authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.pending_invites_for_me() to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.leave_household(uuid) to authenticated;
grant execute on function public.update_display_name(text) to authenticated;
