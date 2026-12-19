-- Our Turntable schema for Neon / local Postgres.
-- Generated from the previous Supabase migrations, with Auth/Storage removed.

create schema if not exists private;
create schema if not exists extensions;

do $$
begin
  create role anon nologin;
exception when duplicate_object then null;
end $$;
do $$
begin
  create role authenticated nologin;
exception when duplicate_object then null;
end $$;
do $$
begin
  create role service_role nologin;
exception when duplicate_object then null;
end $$;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to service_role, authenticated;

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email))),
  password_hash text not null,
  email_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_digest bytea not null unique check (octet_length(token_digest) = 32),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.email_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  purpose text not null check (purpose in ('verify', 'reset')),
  token_digest bytea not null unique check (octet_length(token_digest) = 32),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function private.current_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

revoke all on public.users, public.sessions, public.email_tokens from public, anon, authenticated;

-- from 202612190001_foundation.sql
-- On Rotation foundation: schemas, helpers, households, memberships, invitations.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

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
  id uuid primary key references public.users (id) on delete cascade,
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
  where user_id = (select private.current_user_id())
$$;

create or replace function private.require_member(p_household_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.current_user_id() is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  if not exists (
    select 1 from public.memberships
    where household_id = p_household_id and user_id = private.current_user_id()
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
      and user_id = private.current_user_id()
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

-- handle_new_user is unused without Supabase Auth.

-- Profile rows are created by the application after sign-up.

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
    id = (select private.current_user_id())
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
  using (user_id = (select private.current_user_id()));

create policy invitations_select on public.invitations
  for select to authenticated
  using (
    household_id in (
      select household_id from public.memberships
      where user_id = (select private.current_user_id()) and role = 'owner'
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
  uid uuid := private.current_user_id();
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
    where user_id = private.current_user_id();
end;
$$;

create or replace function public.issue_invite(p_household_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.current_user_id();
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
    set revoked_at = now(), revoked_by = private.current_user_id()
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
  uid uuid := private.current_user_id();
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

  select email, email_verified_at into verified_email, confirmed
  from public.users where id = uid;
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
  uid uuid := private.current_user_id();
  verified_email text;
  confirmed timestamptz;
begin
  if uid is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  select email, email_verified_at into verified_email, confirmed
  from public.users where id = uid;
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
  if p_user_id = private.current_user_id() then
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
  values (p_household_id, p_user_id, private.current_user_id(), 'removed');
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
  where household_id = p_household_id and user_id = private.current_user_id();
  if member_role = 'owner' then
    perform private.raise_app('owner_cannot_leave', 'The owner cannot leave this household');
  end if;
  delete from public.memberships
    where household_id = p_household_id and user_id = private.current_user_id();
  insert into public.membership_events (household_id, user_id, actor_id, kind)
  values (p_household_id, private.current_user_id(), private.current_user_id(), 'left');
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
  if private.current_user_id() is null then
    perform private.raise_app('unauthenticated', 'Sign in required');
  end if;
  if p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 60 then
    perform private.raise_app('invalid_input', 'Enter a display name');
  end if;
  update public.profiles
    set display_name = btrim(p_display_name)
    where id = private.current_user_id()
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


-- from 202612190002_library.sql
-- Albums, releases, tracks, copies, search and write RPCs.

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  artist_kind text not null check (artist_kind in ('credited', 'various', 'unknown')),
  artist_credit text,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  original_year smallint check (original_year between 1860 and 2100),
  genre text,
  source text not null default 'manual' check (source in ('manual', 'musicbrainz')),
  release_group_id uuid,
  artwork_ref text,
  reference_release_id uuid,
  title_norm text generated always as (private.norm(title)) stored,
  artist_norm text generated always as (
    private.norm(
      case
        when artist_kind = 'various' then 'various artists'
        when artist_kind = 'unknown' then 'unknown artist'
        else coalesce(artist_credit, '')
      end
    )
  ) stored,
  match_key text generated always as (
    artist_kind || ':' ||
    case
      when artist_kind = 'credited' then private.norm(coalesce(artist_credit, ''))
      else artist_kind
    end || '|' || private.norm(title)
  ) stored,
  version integer not null default 1,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (artist_kind <> 'credited' or (artist_credit is not null and char_length(btrim(artist_credit)) > 0)),
  unique (household_id, id)
);

create unique index albums_release_group
  on public.albums (household_id, release_group_id)
  where release_group_id is not null;
create index albums_match_key on public.albums (household_id, match_key);
create index albums_title_trgm on public.albums using gin (title_norm extensions.gin_trgm_ops);
create index albums_artist_trgm on public.albums using gin (artist_norm extensions.gin_trgm_ops);

create table public.releases (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  album_id uuid not null,
  source text not null default 'manual' check (source in ('manual', 'musicbrainz')),
  provider_release_id uuid,
  label text,
  release_year smallint,
  barcode_raw text,
  barcode_gtin14 text check (barcode_gtin14 is null or barcode_gtin14 ~ '^[0-9]{14}$'),
  catalog_number text,
  format text not null default 'vinyl',
  source_url text,
  fetched_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  foreign key (household_id, album_id) references public.albums (household_id, id) on delete cascade,
  unique (household_id, id),
  unique (household_id, album_id, id)
);

create unique index releases_provider
  on public.releases (household_id, provider_release_id)
  where provider_release_id is not null;
create index releases_barcode on public.releases (household_id, barcode_gtin14);

alter table public.albums
  add constraint albums_reference_release
  foreign key (household_id, id, reference_release_id)
  references public.releases (household_id, album_id, id);

create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  release_id uuid not null,
  disc_number smallint not null check (disc_number >= 1),
  ordinal smallint not null check (ordinal >= 1),
  position_text text,
  side text,
  title text not null,
  artist_credit text,
  duration_ms integer check (duration_ms is null or duration_ms > 0),
  title_norm text generated always as (private.norm(title)) stored,
  artist_norm text generated always as (private.norm(coalesce(artist_credit, ''))) stored,
  foreign key (household_id, release_id) references public.releases (household_id, id) on delete cascade,
  unique (release_id, disc_number, ordinal)
);

create index tracks_title_trgm on public.tracks using gin (title_norm extensions.gin_trgm_ops);
create index tracks_artist_trgm on public.tracks using gin (artist_norm extensions.gin_trgm_ops);

create table public.copies (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  album_id uuid not null,
  confirmed_release_id uuid,
  owner_user_id uuid,
  location text,
  notes text,
  acquired_on date,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  archived_by uuid references public.profiles (id) on delete set null,
  version integer not null default 1,
  creation_key uuid not null,
  request_hash bytea,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, album_id) references public.albums (household_id, id),
  foreign key (household_id, album_id, confirmed_release_id)
    references public.releases (household_id, album_id, id),
  foreign key (household_id, owner_user_id)
    references public.memberships (household_id, user_id)
    on delete set null (owner_user_id),
  unique (household_id, creation_key),
  unique (household_id, id)
);

create index copies_active_album
  on public.copies (household_id, album_id)
  where archived_at is null;
create index copies_active_created
  on public.copies (household_id, created_at desc)
  where archived_at is null;

create table public.copy_events (
  id bigint generated always as identity primary key,
  household_id uuid not null,
  copy_id uuid not null,
  actor_id uuid,
  kind text not null,
  changed_fields jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  foreign key (household_id, copy_id) references public.copies (household_id, id) on delete cascade
);

create table public.favorites (
  household_id uuid not null,
  user_id uuid not null,
  album_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id, album_id),
  foreign key (household_id, user_id) references public.memberships (household_id, user_id) on delete cascade,
  foreign key (household_id, album_id) references public.albums (household_id, id) on delete cascade
);

create trigger albums_revision after insert or update or delete on public.albums
  for each row execute function private.touch_revision();
create trigger releases_revision after insert or update or delete on public.releases
  for each row execute function private.touch_revision();
create trigger tracks_revision after insert or update or delete on public.tracks
  for each row execute function private.touch_revision();
create trigger copies_revision after insert or update or delete on public.copies
  for each row execute function private.touch_revision();
create trigger favorites_revision after insert or update or delete on public.favorites
  for each row execute function private.touch_revision();

alter table public.albums enable row level security;
alter table public.releases enable row level security;
alter table public.tracks enable row level security;
alter table public.copies enable row level security;
alter table public.copy_events enable row level security;
alter table public.favorites enable row level security;

revoke all on public.albums, public.releases, public.tracks, public.copies,
  public.copy_events, public.favorites from public, anon, authenticated;
grant select on public.albums, public.releases, public.tracks, public.copies,
  public.copy_events, public.favorites to authenticated;

create policy albums_select on public.albums for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy releases_select on public.releases for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy tracks_select on public.tracks for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy copies_select on public.copies for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy copy_events_select on public.copy_events for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy favorites_select on public.favorites for select to authenticated
  using (household_id in (select private.my_household_ids()) and user_id = (select private.current_user_id()));

create or replace function private.insert_tracks(
  p_household_id uuid,
  p_release_id uuid,
  p_tracks jsonb
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
begin
  if p_tracks is null then
    return;
  end if;
  for item in select * from jsonb_array_elements(p_tracks)
  loop
    insert into public.tracks (
      household_id, release_id, disc_number, ordinal, position_text, side,
      title, artist_credit, duration_ms
    ) values (
      p_household_id,
      p_release_id,
      coalesce((item ->> 'discNumber')::smallint, 1),
      (item ->> 'ordinal')::smallint,
      nullif(item ->> 'positionText', ''),
      nullif(item ->> 'side', ''),
      item ->> 'title',
      nullif(item ->> 'artistCredit', ''),
      nullif(item ->> 'durationMs', '')::integer
    );
  end loop;
end;
$$;

create or replace function public.add_copy(
  p_household_id uuid,
  p_creation_key uuid,
  p_artist_kind text,
  p_artist_credit text,
  p_title text,
  p_original_year integer,
  p_genre text,
  p_tracks jsonb,
  p_location text,
  p_notes text,
  p_owner_user_id uuid,
  p_acquired_on date,
  p_duplicate_decision text,
  p_acknowledged_copy_ids uuid[],
  p_album_id uuid,
  p_release_group_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.current_user_id();
  existing public.copies;
  album public.albums;
  rel public.releases;
  copy public.copies;
  payload_hash bytea;
  dup_ids uuid[];
  archived_ids uuid[];
  v_match_key text;
begin
  perform private.require_member(p_household_id);
  perform pg_advisory_xact_lock(hashtextextended('hh:' || p_household_id::text, 0));

  payload_hash := extensions.digest(
    convert_to(coalesce(p_artist_kind, '') || '|' || coalesce(p_artist_credit, '') || '|' || coalesce(p_title, '') || '|' || coalesce(p_album_id::text, ''), 'utf8'),
    'sha256'
  );

  select * into existing
  from public.copies
  where household_id = p_household_id and creation_key = p_creation_key;
  if existing.id is not null then
    if existing.request_hash is not null and existing.request_hash <> payload_hash then
      perform private.raise_app('invalid_input', 'This save was already used with different details');
    end if;
    return jsonb_build_object('copy', to_jsonb(existing), 'idempotent', true);
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    perform private.raise_app('invalid_input', 'Enter an album title');
  end if;
  if p_artist_kind not in ('credited', 'various', 'unknown') then
    perform private.raise_app('invalid_input', 'Choose an artist');
  end if;
  if p_artist_kind = 'credited' and (p_artist_credit is null or char_length(btrim(p_artist_credit)) = 0) then
    perform private.raise_app('invalid_input', 'Enter an artist');
  end if;

  v_match_key := p_artist_kind || ':' ||
    case when p_artist_kind = 'credited' then private.norm(p_artist_credit) else p_artist_kind end
    || '|' || private.norm(p_title);

  if p_album_id is not null then
    select * into album from public.albums
      where household_id = p_household_id and id = p_album_id;
    if album.id is null then
      perform private.raise_app('not_found', 'Not found');
    end if;
  elsif p_duplicate_decision is distinct from 'different_album' then
    select * into album
    from public.albums
    where household_id = p_household_id
      and (
        (p_release_group_id is not null and release_group_id = p_release_group_id)
        or albums.match_key = v_match_key
      )
    order by created_at
    limit 1;
  end if;

  if album.id is not null then
    select coalesce(array_agg(c.id), '{}') into dup_ids
    from public.copies c
    where c.household_id = p_household_id
      and c.album_id = album.id
      and c.archived_at is null;

    select coalesce(array_agg(c.id), '{}') into archived_ids
    from public.copies c
    where c.household_id = p_household_id
      and c.album_id = album.id
      and c.archived_at is not null;

    if coalesce(array_length(dup_ids, 1), 0) > 0
       and p_duplicate_decision is distinct from 'add_another' then
      if p_acknowledged_copy_ids is null
         or not (dup_ids <@ p_acknowledged_copy_ids and p_acknowledged_copy_ids <@ dup_ids) then
        return jsonb_build_object(
          'duplicate', true,
          'albumId', album.id,
          'copyIds', to_jsonb(dup_ids)
        );
      end if;
      perform private.raise_app('duplicate', 'This album is already on your shelf');
    end if;

    if coalesce(array_length(dup_ids, 1), 0) = 0
       and coalesce(array_length(archived_ids, 1), 0) > 0
       and p_duplicate_decision is distinct from 'add_another'
       and p_duplicate_decision is distinct from 'restore' then
      return jsonb_build_object(
        'archived', true,
        'albumId', album.id,
        'copyIds', to_jsonb(archived_ids)
      );
    end if;
  end if;

  if album.id is null then
    insert into public.albums (
      household_id, artist_kind, artist_credit, title, original_year, genre,
      source, release_group_id, created_by
    ) values (
      p_household_id,
      p_artist_kind,
      case when p_artist_kind = 'credited' then btrim(p_artist_credit) else null end,
      btrim(p_title),
      p_original_year,
      nullif(btrim(coalesce(p_genre, '')), ''),
      case when p_release_group_id is null then 'manual' else 'musicbrainz' end,
      p_release_group_id,
      uid
    ) returning * into album;
  end if;

  if p_tracks is not null and jsonb_typeof(p_tracks) = 'array' and jsonb_array_length(p_tracks) > 0 then
    insert into public.releases (household_id, album_id, source, format)
    values (p_household_id, album.id, 'manual', 'vinyl')
    returning * into rel;
    perform private.insert_tracks(p_household_id, rel.id, p_tracks);
    if album.reference_release_id is null then
      update public.albums set reference_release_id = rel.id, updated_at = now()
        where id = album.id;
    end if;
  end if;

  insert into public.copies (
    household_id, album_id, confirmed_release_id, owner_user_id, location, notes,
    acquired_on, created_by, updated_by, creation_key, request_hash
  ) values (
    p_household_id,
    album.id,
    rel.id,
    p_owner_user_id,
    nullif(btrim(coalesce(p_location, '')), ''),
    nullif(btrim(coalesce(p_notes, '')), ''),
    p_acquired_on,
    uid,
    uid,
    p_creation_key,
    payload_hash
  ) returning * into copy;

  insert into public.copy_events (household_id, copy_id, actor_id, kind, changed_fields)
  values (p_household_id, copy.id, uid, 'created', jsonb_build_object('albumId', album.id));

  return jsonb_build_object('copy', to_jsonb(copy), 'albumId', album.id, 'idempotent', false);
end;
$$;

create or replace function public.edit_copy(
  p_copy_id uuid,
  p_expected_version integer,
  p_location text,
  p_notes text,
  p_owner_user_id uuid,
  p_acquired_on date
) returns public.copies
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.copies;
begin
  select * into rec from public.copies where id = p_copy_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'Someone else changed this copy');
  end if;
  update public.copies
    set location = nullif(btrim(coalesce(p_location, '')), ''),
        notes = nullif(btrim(coalesce(p_notes, '')), ''),
        owner_user_id = p_owner_user_id,
        acquired_on = p_acquired_on,
        updated_by = private.current_user_id(),
        updated_at = now(),
        version = version + 1
    where id = p_copy_id
    returning * into rec;
  insert into public.copy_events (household_id, copy_id, actor_id, kind, changed_fields)
  values (rec.household_id, rec.id, private.current_user_id(), 'edited', jsonb_build_object('version', rec.version));
  return rec;
end;
$$;

create or replace function public.archive_copy(p_copy_id uuid, p_expected_version integer)
returns public.copies
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.copies;
begin
  select * into rec from public.copies where id = p_copy_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'Someone else changed this copy');
  end if;
  update public.copies
    set archived_at = now(), archived_by = private.current_user_id(), version = version + 1, updated_at = now()
    where id = p_copy_id
    returning * into rec;
  insert into public.copy_events (household_id, copy_id, actor_id, kind)
  values (rec.household_id, rec.id, private.current_user_id(), 'archived');
  return rec;
end;
$$;

create or replace function public.restore_copy(p_copy_id uuid, p_expected_version integer)
returns public.copies
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.copies;
begin
  select * into rec from public.copies where id = p_copy_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'Someone else changed this copy');
  end if;
  update public.copies
    set archived_at = null, archived_by = null, version = version + 1, updated_at = now()
    where id = p_copy_id
    returning * into rec;
  insert into public.copy_events (household_id, copy_id, actor_id, kind)
  values (rec.household_id, rec.id, private.current_user_id(), 'restored');
  return rec;
end;
$$;

create or replace function public.change_copy_match(
  p_copy_id uuid,
  p_expected_version integer,
  p_confirmed_release_id uuid
) returns public.copies
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.copies;
begin
  select * into rec from public.copies where id = p_copy_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'Someone else changed this copy');
  end if;
  if p_confirmed_release_id is not null and not exists (
    select 1 from public.releases
    where id = p_confirmed_release_id
      and household_id = rec.household_id
      and album_id = rec.album_id
  ) then
    perform private.raise_app('invalid_input', 'That edition does not belong to this album');
  end if;
  update public.copies
    set confirmed_release_id = p_confirmed_release_id,
        version = version + 1,
        updated_by = private.current_user_id(),
        updated_at = now()
    where id = p_copy_id
    returning * into rec;
  return rec;
end;
$$;

create or replace function public.replace_release_tracks(
  p_release_id uuid,
  p_expected_version integer,
  p_tracks jsonb
) returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.releases;
  manual public.releases;
begin
  select * into rec from public.releases where id = p_release_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'Someone else changed this tracklist');
  end if;

  if rec.source = 'musicbrainz' then
    insert into public.releases (household_id, album_id, source, format)
    values (rec.household_id, rec.album_id, 'manual', rec.format)
    returning * into manual;
    perform private.insert_tracks(rec.household_id, manual.id, p_tracks);
    update public.copies
      set confirmed_release_id = manual.id, version = version + 1, updated_at = now()
      where confirmed_release_id = rec.id;
    update public.albums
      set reference_release_id = manual.id, updated_at = now()
      where reference_release_id = rec.id;
    return manual;
  end if;

  delete from public.tracks where release_id = rec.id;
  perform private.insert_tracks(rec.household_id, rec.id, p_tracks);
  update public.releases set version = version + 1 where id = rec.id returning * into rec;
  return rec;
end;
$$;

create or replace function public.search_library(
  p_household_id uuid,
  p_query text,
  p_sort text,
  p_limit integer default 50,
  p_offset integer default 0
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := private.norm(coalesce(p_query, ''));
  result jsonb;
begin
  perform private.require_member(p_household_id);

  with active as (
    select c.*, a.title, a.artist_kind, a.artist_credit, a.original_year, a.artwork_ref,
           a.title_norm, a.artist_norm, a.reference_release_id,
           coalesce(c.confirmed_release_id, a.reference_release_id) as effective_release_id
    from public.copies c
    join public.albums a on a.id = c.album_id and a.household_id = c.household_id
    where c.household_id = p_household_id and c.archived_at is null
  ),
  grouped as (
    select
      a.album_id,
      min(a.title) as title,
      min(a.artist_kind) as artist_kind,
      min(a.artist_credit) as artist_credit,
      min(a.original_year) as original_year,
      min(a.artwork_ref) as artwork_ref,
      count(*) as copy_count,
      max(a.created_at) as last_added,
      min(a.title_norm) as title_norm,
      min(a.artist_norm) as artist_norm
    from active a
    group by a.album_id
  ),
  track_hits as (
    select
      act.album_id,
      t.title as track_title,
      t.position_text,
      t.side,
      act.location,
      act.id as copy_id,
      (act.confirmed_release_id is null) as tentative
    from active act
    join public.tracks t on t.release_id = act.effective_release_id
    where q <> '' and (
      t.title_norm like '%' || q || '%'
      or t.artist_norm like '%' || q || '%'
    )
  ),
  album_hits as (
    select g.*
    from grouped g
    where q = ''
       or g.title_norm like '%' || q || '%'
       or g.artist_norm like '%' || q || '%'
       or g.album_id in (select album_id from track_hits)
  ),
  ranked as (
    select
      h.*,
      case
        when q = '' then 0
        when h.title_norm = q or h.artist_norm = q then 3
        when h.title_norm like q || '%' or h.artist_norm like q || '%' then 2
        else 1
      end as rank
    from album_hits h
  )
  select jsonb_build_object(
    'albums', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb)
      from (
        select
          r.album_id as id,
          r.title,
          r.artist_kind as "artistKind",
          r.artist_credit as "artistCredit",
          r.original_year as "originalYear",
          r.artwork_ref as "artworkRef",
          r.copy_count as "copyCount",
          (
            select jsonb_agg(jsonb_build_object(
              'copyId', th.copy_id,
              'title', th.track_title,
              'position', th.position_text,
              'side', th.side,
              'location', th.location,
              'tentative', th.tentative
            ))
            from track_hits th
            where th.album_id = r.album_id
          ) as matches
        from ranked r
        order by
          case when q = '' then 0 else -r.rank end,
          case p_sort
            when 'artist' then r.artist_norm
            when 'title' then r.title_norm
            else null
          end nulls last,
          case when p_sort = 'year' then r.original_year end desc nulls last,
          case when p_sort = 'recent' or p_sort is null or q <> '' then r.last_added end desc,
          r.title_norm
        limit greatest(p_limit, 1)
        offset greatest(p_offset, 0)
      ) x
    ), '[]'::jsonb),
    'albumCount', (select count(*) from grouped),
    'copyCount', (select count(*) from active),
    'incompleteTracklists', (
      select count(*) from grouped g
      join public.albums a on a.id = g.album_id
      where a.reference_release_id is null
        and not exists (
          select 1 from public.copies c
          where c.album_id = g.album_id and c.archived_at is null and c.confirmed_release_id is not null
        )
    )
  ) into result;

  return result;
end;
$$;

create or replace function public.set_favorite(p_household_id uuid, p_album_id uuid, p_favorite boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_member(p_household_id);
  if p_favorite then
    insert into public.favorites (household_id, user_id, album_id)
    values (p_household_id, private.current_user_id(), p_album_id)
    on conflict do nothing;
  else
    delete from public.favorites
      where household_id = p_household_id and user_id = private.current_user_id() and album_id = p_album_id;
  end if;
end;
$$;

revoke all on function public.add_copy(uuid, uuid, text, text, text, integer, text, jsonb, text, text, uuid, date, text, uuid[], uuid, uuid) from public, anon;
revoke all on function public.edit_copy(uuid, integer, text, text, uuid, date) from public, anon;
revoke all on function public.archive_copy(uuid, integer) from public, anon;
revoke all on function public.restore_copy(uuid, integer) from public, anon;
revoke all on function public.change_copy_match(uuid, integer, uuid) from public, anon;
revoke all on function public.replace_release_tracks(uuid, integer, jsonb) from public, anon;
revoke all on function public.search_library(uuid, text, text, integer, integer) from public, anon;
revoke all on function public.set_favorite(uuid, uuid, boolean) from public, anon;

grant execute on function public.add_copy(uuid, uuid, text, text, text, integer, text, jsonb, text, text, uuid, date, text, uuid[], uuid, uuid) to authenticated;
grant execute on function public.edit_copy(uuid, integer, text, text, uuid, date) to authenticated;
grant execute on function public.archive_copy(uuid, integer) to authenticated;
grant execute on function public.restore_copy(uuid, integer) to authenticated;
grant execute on function public.change_copy_match(uuid, integer, uuid) to authenticated;
grant execute on function public.replace_release_tracks(uuid, integer, jsonb) to authenticated;
grant execute on function public.search_library(uuid, text, text, integer, integer) to authenticated;
grant execute on function public.set_favorite(uuid, uuid, boolean) to authenticated;


-- from 202612190003_catalog_jobs.sql
-- Provider cache, rate gates, jobs, scan tables.

create table private.provider_cache (
  provider text not null,
  kind text not null,
  cache_key text not null,
  response jsonb,
  status text not null check (status in ('hit', 'negative')),
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (provider, kind, cache_key)
);

create table private.rate_gates (
  provider text primary key,
  next_slot_at timestamptz not null default now()
);

insert into private.rate_gates (provider) values ('musicbrainz'), ('coverart'), ('discogs');

create table public.scan_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  default_location text,
  default_owner_user_id uuid,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (household_id, id),
  foreign key (household_id, default_owner_user_id)
    references public.memberships (household_id, user_id)
    on delete set null (default_owner_user_id)
);

create table public.scan_captures (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  session_id uuid not null,
  capture_uuid uuid not null,
  sequence integer not null,
  image_key text,
  thumb_key text,
  image_expires_at timestamptz,
  perceptual_hash text,
  created_at timestamptz not null default now(),
  foreign key (household_id, session_id) references public.scan_sessions (household_id, id) on delete cascade,
  unique (household_id, capture_uuid),
  unique (session_id, sequence),
  unique (household_id, id)
);

create table public.scan_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  session_id uuid not null,
  capture_id uuid not null,
  detection_index integer not null default 0,
  bbox jsonb,
  state text not null check (state in ('queued', 'processing', 'ready', 'needs_review', 'failed', 'saved', 'discarded')),
  candidates jsonb,
  failure_code text,
  saved_copy_id uuid,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, session_id) references public.scan_sessions (household_id, id) on delete cascade,
  foreign key (household_id, capture_id) references public.scan_captures (household_id, id) on delete cascade,
  foreign key (household_id, saved_copy_id) references public.copies (household_id, id),
  unique (capture_id, detection_index),
  check ((state = 'saved') = (saved_copy_id is not null))
);

create table private.jobs (
  id bigint generated always as identity primary key,
  household_id uuid references public.households (id) on delete cascade,
  kind text not null,
  target_id uuid not null,
  target_version integer not null,
  state text not null default 'queued' check (state in ('queued', 'leased', 'succeeded', 'failed', 'cancelled')),
  priority smallint not null default 0,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  last_error_code text,
  unique (kind, target_id, target_version)
);

create index jobs_available on private.jobs (priority desc, available_at)
  where state = 'queued';

create table public.vision_usage (
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  primary key (household_id, day)
);

alter table public.scan_sessions enable row level security;
alter table public.scan_captures enable row level security;
alter table public.scan_items enable row level security;
alter table public.vision_usage enable row level security;

revoke all on public.scan_sessions, public.scan_captures, public.scan_items, public.vision_usage
  from public, anon, authenticated;
grant select on public.scan_sessions, public.scan_items to authenticated;
grant select (id, household_id, session_id, capture_uuid, sequence, image_expires_at, perceptual_hash, created_at)
  on public.scan_captures to authenticated;

create policy scan_sessions_select on public.scan_sessions for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy scan_captures_select on public.scan_captures for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy scan_items_select on public.scan_items for select to authenticated
  using (household_id in (select private.my_household_ids()));

create trigger scan_sessions_revision after insert or update or delete on public.scan_sessions
  for each row execute function private.touch_revision();
create trigger scan_items_revision after insert or update or delete on public.scan_items
  for each row execute function private.touch_revision();

create or replace function public.start_scan_session(
  p_household_id uuid,
  p_default_location text,
  p_default_owner_user_id uuid
) returns public.scan_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.scan_sessions;
begin
  perform private.require_member(p_household_id);
  insert into public.scan_sessions (household_id, created_by, default_location, default_owner_user_id)
  values (p_household_id, private.current_user_id(), nullif(btrim(coalesce(p_default_location, '')), ''), p_default_owner_user_id)
  returning * into rec;
  return rec;
end;
$$;

create or replace function public.finish_scan_session(p_session_id uuid)
returns public.scan_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.scan_sessions;
begin
  select * into rec from public.scan_sessions where id = p_session_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  update public.scan_sessions set finished_at = now() where id = p_session_id returning * into rec;
  return rec;
end;
$$;

create or replace function public.ack_capture(
  p_household_id uuid,
  p_session_id uuid,
  p_capture_uuid uuid,
  p_image_key text,
  p_thumb_key text,
  p_perceptual_hash text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  sess public.scan_sessions;
  cap public.scan_captures;
  item public.scan_items;
  seq integer;
begin
  perform private.require_member(p_household_id);
  select * into sess from public.scan_sessions
    where id = p_session_id and household_id = p_household_id;
  if sess.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;

  select * into cap from public.scan_captures
    where household_id = p_household_id and capture_uuid = p_capture_uuid;
  if cap.id is not null then
    select * into item from public.scan_items where capture_id = cap.id and detection_index = 0;
    return jsonb_build_object('capture', to_jsonb(cap), 'item', to_jsonb(item), 'idempotent', true);
  end if;

  select coalesce(max(sequence), 0) + 1 into seq
  from public.scan_captures where session_id = p_session_id;

  insert into public.scan_captures (
    household_id, session_id, capture_uuid, sequence, image_key, thumb_key,
    image_expires_at, perceptual_hash
  ) values (
    p_household_id, p_session_id, p_capture_uuid, seq, p_image_key, p_thumb_key,
    now() + interval '7 days', p_perceptual_hash
  ) returning * into cap;

  insert into public.scan_items (household_id, session_id, capture_id, state)
  values (p_household_id, p_session_id, cap.id, 'queued')
  returning * into item;

  insert into private.jobs (household_id, kind, target_id, target_version, priority)
  values (p_household_id, 'recognize', item.id, item.version, 10)
  on conflict (kind, target_id, target_version) do nothing;

  return jsonb_build_object('capture', to_jsonb(cap), 'item', to_jsonb(item), 'idempotent', false);
end;
$$;

create or replace function public.retry_scan(p_item_id uuid, p_expected_version integer)
returns public.scan_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.scan_items;
begin
  select * into rec from public.scan_items where id = p_item_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'This scan changed');
  end if;
  if rec.state <> 'failed' then
    perform private.raise_app('conflict', 'Only failed scans can be retried');
  end if;
  update public.scan_items
    set state = 'queued', failure_code = null, version = version + 1, updated_at = now()
    where id = p_item_id
    returning * into rec;
  insert into private.jobs (household_id, kind, target_id, target_version, priority)
  values (rec.household_id, 'recognize', rec.id, rec.version, 10)
  on conflict do nothing;
  return rec;
end;
$$;

create or replace function public.discard_scan(p_item_id uuid, p_expected_version integer)
returns public.scan_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.scan_items;
begin
  select * into rec from public.scan_items where id = p_item_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'This scan changed');
  end if;
  if rec.state in ('saved', 'discarded') then
    perform private.raise_app('conflict', 'This scan is already finished');
  end if;
  update public.scan_items
    set state = 'discarded', version = version + 1, updated_at = now()
    where id = p_item_id
    returning * into rec;
  update private.jobs
    set state = 'cancelled'
    where target_id = rec.id and state in ('queued', 'leased');
  return rec;
end;
$$;

create or replace function public.review_scan(
  p_item_id uuid,
  p_expected_version integer,
  p_artist_kind text,
  p_artist_credit text,
  p_title text,
  p_location text,
  p_duplicate_decision text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.scan_items;
  sess public.scan_sessions;
  added jsonb;
  copy_id uuid;
begin
  select * into rec from public.scan_items where id = p_item_id for update;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_member(rec.household_id);
  if rec.state = 'saved' then
    return jsonb_build_object('copyId', rec.saved_copy_id, 'idempotent', true);
  end if;
  if rec.version <> p_expected_version then
    perform private.raise_app('stale_version', 'This scan changed');
  end if;
  if rec.state not in ('ready', 'needs_review', 'failed') then
    perform private.raise_app('conflict', 'This scan is not ready to save');
  end if;

  select * into sess from public.scan_sessions where id = rec.session_id;

  added := public.add_copy(
    rec.household_id,
    rec.id,
    coalesce(p_artist_kind, 'credited'),
    p_artist_credit,
    p_title,
    null, null, null,
    coalesce(p_location, sess.default_location),
    null,
    sess.default_owner_user_id,
    null,
    p_duplicate_decision,
    null,
    null,
    null
  );

  if (added ->> 'duplicate')::boolean is true or (added ->> 'archived')::boolean is true then
    return added;
  end if;

  copy_id := (added -> 'copy' ->> 'id')::uuid;
  update public.scan_items
    set state = 'saved', saved_copy_id = copy_id, version = version + 1, updated_at = now()
    where id = rec.id;

  return jsonb_build_object('copyId', copy_id, 'idempotent', false);
end;
$$;

-- Worker RPCs (service_role only)
create or replace function public.worker_claim_job(p_lease_seconds integer default 60)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec private.jobs;
begin
  update private.jobs
    set state = 'queued', lease_until = null, lease_token = null
    where state = 'leased' and lease_until < now();

  update private.jobs
    set state = 'leased',
        lease_until = now() + make_interval(secs => p_lease_seconds),
        lease_token = gen_random_uuid(),
        attempts = attempts + 1
    where id = (
      select id from private.jobs
      where state = 'queued' and available_at <= now()
      order by priority desc, available_at
      for update skip locked
      limit 1
    )
    returning * into rec;
  if rec.id is null then
    return null;
  end if;
  return to_jsonb(rec);
end;
$$;

create or replace function public.worker_complete_job(
  p_job_id bigint,
  p_lease_token uuid,
  p_item_id uuid,
  p_expected_version integer,
  p_state text,
  p_candidates jsonb,
  p_failure_code text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.jobs;
  item public.scan_items;
begin
  select * into job from private.jobs where id = p_job_id for update;
  if job.id is null or job.lease_token is distinct from p_lease_token or job.state <> 'leased' then
    return false;
  end if;
  select * into item from public.scan_items where id = p_item_id for update;
  if item.id is null or item.version <> p_expected_version or item.state in ('saved', 'discarded') then
    update private.jobs set state = 'cancelled' where id = p_job_id;
    return false;
  end if;
  update public.scan_items
    set state = p_state,
        candidates = p_candidates,
        failure_code = p_failure_code,
        version = version + 1,
        updated_at = now()
    where id = p_item_id;
  update private.jobs set state = 'succeeded' where id = p_job_id;
  return true;
end;
$$;

create or replace function public.worker_fail_job(
  p_job_id bigint,
  p_lease_token uuid,
  p_error_code text,
  p_retry boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.jobs;
begin
  select * into job from private.jobs where id = p_job_id for update;
  if job.id is null or job.lease_token is distinct from p_lease_token then
    return;
  end if;
  if p_retry and job.attempts < job.max_attempts then
    update private.jobs
      set state = 'queued',
          available_at = now() + make_interval(secs => least(60, 2 ^ job.attempts)),
          lease_until = null,
          lease_token = null,
          last_error_code = p_error_code
      where id = p_job_id;
  else
    update private.jobs
      set state = 'failed', last_error_code = p_error_code
      where id = p_job_id;
    update public.scan_items
      set state = 'failed', failure_code = p_error_code, version = version + 1, updated_at = now()
      where id = job.target_id and state not in ('saved', 'discarded');
  end if;
end;
$$;

create or replace function public.worker_reserve_slot(p_provider text, p_spacing_ms integer, p_interactive boolean)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  slot timestamptz;
  current_next timestamptz;
begin
  select next_slot_at into current_next from private.rate_gates where provider = p_provider for update;
  if current_next is null then
    insert into private.rate_gates (provider, next_slot_at) values (p_provider, now());
    current_next := now();
  end if;
  if not p_interactive and current_next > now() then
    return null;
  end if;
  slot := greatest(current_next, clock_timestamp());
  update private.rate_gates
    set next_slot_at = slot + make_interval(secs => p_spacing_ms / 1000.0)
    where provider = p_provider;
  return slot;
end;
$$;

create or replace function public.worker_cache_get(p_provider text, p_kind text, p_key text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select response from private.provider_cache
  where provider = p_provider and kind = p_kind and cache_key = p_key and expires_at > now()
$$;

create or replace function public.worker_cache_put(
  p_provider text, p_kind text, p_key text, p_response jsonb, p_status text, p_ttl interval
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.provider_cache (provider, kind, cache_key, response, status, expires_at)
  values (p_provider, p_kind, p_key, p_response, p_status, now() + p_ttl)
  on conflict (provider, kind, cache_key)
  do update set response = excluded.response, status = excluded.status,
                fetched_at = now(), expires_at = excluded.expires_at
$$;

create or replace function public.enqueue_enrichment(p_household_id uuid, p_copy_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.copies;
begin
  perform private.require_member(p_household_id);
  select * into rec from public.copies where id = p_copy_id and household_id = p_household_id;
  if rec.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  insert into private.jobs (household_id, kind, target_id, target_version, priority)
  values (p_household_id, 'enrich', rec.id, rec.version, 1)
  on conflict do nothing;
end;
$$;

revoke all on function public.start_scan_session(uuid, text, uuid) from public, anon;
revoke all on function public.finish_scan_session(uuid) from public, anon;
revoke all on function public.ack_capture(uuid, uuid, uuid, text, text, text) from public, anon;
revoke all on function public.retry_scan(uuid, integer) from public, anon;
revoke all on function public.discard_scan(uuid, integer) from public, anon;
revoke all on function public.review_scan(uuid, integer, text, text, text, text, text) from public, anon;
revoke all on function public.enqueue_enrichment(uuid, uuid) from public, anon;

grant execute on function public.start_scan_session(uuid, text, uuid) to authenticated;
grant execute on function public.finish_scan_session(uuid) to authenticated;
grant execute on function public.ack_capture(uuid, uuid, uuid, text, text, text) to authenticated;
grant execute on function public.retry_scan(uuid, integer) to authenticated;
grant execute on function public.discard_scan(uuid, integer) to authenticated;
grant execute on function public.review_scan(uuid, integer, text, text, text, text, text) to authenticated;
grant execute on function public.enqueue_enrichment(uuid, uuid) to authenticated;

revoke all on function public.worker_claim_job(integer) from public, anon, authenticated;
revoke all on function public.worker_complete_job(bigint, uuid, uuid, integer, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.worker_fail_job(bigint, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.worker_reserve_slot(text, integer, boolean) from public, anon, authenticated;
revoke all on function public.worker_cache_get(text, text, text) from public, anon, authenticated;
revoke all on function public.worker_cache_put(text, text, text, jsonb, text, interval) from public, anon, authenticated;

grant execute on function public.worker_claim_job(integer) to service_role;
grant execute on function public.worker_complete_job(bigint, uuid, uuid, integer, text, jsonb, text) to service_role;
grant execute on function public.worker_fail_job(bigint, uuid, text, boolean) to service_role;
grant execute on function public.worker_reserve_slot(text, integer, boolean) to service_role;
grant execute on function public.worker_cache_get(text, text, text) to service_role;
grant execute on function public.worker_cache_put(text, text, text, jsonb, text, interval) to service_role;
grant execute on function public.worker_reserve_slot(text, integer, boolean) to authenticated;
grant execute on function public.worker_cache_get(text, text, text) to authenticated;
grant execute on function public.worker_cache_put(text, text, text, jsonb, text, interval) to authenticated;


-- from 202612190005_worker_finish.sql
create or replace function public.worker_finish_job(p_job_id bigint, p_lease_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.jobs;
begin
  select * into job from private.jobs where id = p_job_id for update;
  if job.id is null or job.lease_token is distinct from p_lease_token or job.state <> 'leased' then
    return false;
  end if;
  update private.jobs set state = 'succeeded' where id = p_job_id;
  return true;
end;
$$;

revoke all on function public.worker_finish_job(bigint, uuid) from public, anon, authenticated;
grant execute on function public.worker_finish_job(bigint, uuid) to service_role;


-- from 202612190006_household_and_catalog.sql
-- Membership insert already bumps household_revisions. Creating a household
-- must not insert a second revision row.
create or replace function public.create_household(p_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.current_user_id();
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
  values (rec.id, 1)
  on conflict (household_id) do nothing;

  update public.user_preferences
    set last_household_id = rec.id, updated_at = now()
    where user_id = uid;

  return rec;
end;
$$;

create or replace function public.attach_catalog_release(
  p_household_id uuid,
  p_album_id uuid,
  p_provider_release_id text,
  p_release_year integer,
  p_barcode_raw text,
  p_catalog_number text,
  p_tracks jsonb,
  p_artwork_ref text
) returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  album public.albums;
  rel public.releases;
  gtin text;
begin
  perform private.require_member(p_household_id);
  select * into album
  from public.albums
  where household_id = p_household_id and id = p_album_id;
  if album.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;

  select * into rel
  from public.releases
  where household_id = p_household_id
    and album_id = p_album_id
    and provider_release_id = p_provider_release_id;
  if rel.id is not null then
    return rel;
  end if;

  if p_barcode_raw is not null and p_barcode_raw <> '' then
    gtin := lpad(regexp_replace(p_barcode_raw, '\D', '', 'g'), 14, '0');
  end if;

  insert into public.releases (
    household_id, album_id, source, provider_release_id, release_year,
    barcode_raw, barcode_gtin14, catalog_number, format, fetched_at
  ) values (
    p_household_id,
    p_album_id,
    'musicbrainz',
    p_provider_release_id,
    p_release_year,
    nullif(btrim(coalesce(p_barcode_raw, '')), ''),
    gtin,
    nullif(btrim(coalesce(p_catalog_number, '')), ''),
    'vinyl',
    now()
  ) returning * into rel;

  perform private.insert_tracks(p_household_id, rel.id, p_tracks);

  update public.albums
    set reference_release_id = coalesce(reference_release_id, rel.id),
        artwork_ref = coalesce(artwork_ref, nullif(btrim(coalesce(p_artwork_ref, '')), '')),
        updated_at = now(),
        version = version + 1
    where id = album.id;

  return rel;
end;
$$;

create or replace function public.worker_apply_enrichment(
  p_copy_id uuid,
  p_provider_release_id text,
  p_release_year integer,
  p_barcode_raw text,
  p_catalog_number text,
  p_tracks jsonb,
  p_artwork_ref text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  copy public.copies;
  album public.albums;
  rel public.releases;
  gtin text;
begin
  select * into copy from public.copies where id = p_copy_id;
  if copy.id is null then
    return null;
  end if;
  select * into album from public.albums where id = copy.album_id;
  if album.id is null then
    return null;
  end if;

  select * into rel
  from public.releases
  where household_id = copy.household_id
    and album_id = album.id
    and provider_release_id = p_provider_release_id;
  if rel.id is not null then
    return rel.id;
  end if;

  if p_barcode_raw is not null and p_barcode_raw <> '' then
    gtin := lpad(regexp_replace(p_barcode_raw, '\D', '', 'g'), 14, '0');
  end if;

  insert into public.releases (
    household_id, album_id, source, provider_release_id, release_year,
    barcode_raw, barcode_gtin14, catalog_number, format, fetched_at
  ) values (
    copy.household_id,
    album.id,
    'musicbrainz',
    p_provider_release_id,
    p_release_year,
    nullif(btrim(coalesce(p_barcode_raw, '')), ''),
    gtin,
    nullif(btrim(coalesce(p_catalog_number, '')), ''),
    'vinyl',
    now()
  ) returning * into rel;

  perform private.insert_tracks(copy.household_id, rel.id, p_tracks);

  update public.albums
    set reference_release_id = coalesce(reference_release_id, rel.id),
        artwork_ref = coalesce(artwork_ref, nullif(btrim(coalesce(p_artwork_ref, '')), '')),
        updated_at = now()
    where id = album.id;

  return rel.id;
end;
$$;

revoke all on function public.attach_catalog_release(uuid, uuid, text, integer, text, text, jsonb, text) from public, anon;
grant execute on function public.attach_catalog_release(uuid, uuid, text, integer, text, text, jsonb, text) to authenticated;

revoke all on function public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text) to service_role;


-- from 202612190007_invite_expires.sql
-- RETURNS TABLE columns are PL/pgSQL variables, so unqualified expires_at
-- assignments collide with invitations.expires_at.
create or replace function public.issue_invite(p_household_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.current_user_id();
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
  from public.invitations i
  where i.household_id = p_household_id
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now();
  if pending_count >= 10 then
    perform private.raise_app('rate_limited', 'Too many pending invitations');
  end if;

  update public.invitations i
    set revoked_at = now(), revoked_by = uid
    where i.household_id = p_household_id
      and i.normalized_email = email
      and i.accepted_at is null
      and i.revoked_at is null;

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
  select * into inv from public.invitations i where i.id = p_invitation_id;
  if inv.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_owner(inv.household_id);
  if inv.accepted_at is not null or inv.revoked_at is not null then
    perform private.raise_app('invite_invalid', 'This invitation can no longer be used');
  end if;

  raw := extensions.gen_random_bytes(32);
  tok := rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=');
  update public.invitations i
    set token_digest = extensions.digest(raw, 'sha256'),
        expires_at = now() + interval '72 hours'
    where i.id = inv.id
    returning * into inv;

  invitation_id := inv.id;
  token := tok;
  expires_at := inv.expires_at;
  return next;
end;
$$;


grant usage on schema private to authenticated, service_role;
grant execute on function private.current_user_id() to authenticated, service_role;
grant execute on function private.my_household_ids() to authenticated, service_role;

do $$
declare
  rec record;
begin
  for rec in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'schema_migrations'
  loop
    execute format('alter table public.%I enable row level security', rec.relname);
  end loop;
end $$;

alter table if exists public.schema_migrations disable row level security;

do $$
begin
  execute format('grant authenticated to %I', current_user);
  execute format('grant service_role to %I', current_user);
end $$;

