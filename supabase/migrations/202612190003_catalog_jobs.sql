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
  values (p_household_id, auth.uid(), nullif(btrim(coalesce(p_default_location, '')), ''), p_default_owner_user_id)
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
