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
  using (household_id in (select private.my_household_ids()) and user_id = (select auth.uid()));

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
  uid uuid := auth.uid();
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
        updated_by = auth.uid(),
        updated_at = now(),
        version = version + 1
    where id = p_copy_id
    returning * into rec;
  insert into public.copy_events (household_id, copy_id, actor_id, kind, changed_fields)
  values (rec.household_id, rec.id, auth.uid(), 'edited', jsonb_build_object('version', rec.version));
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
    set archived_at = now(), archived_by = auth.uid(), version = version + 1, updated_at = now()
    where id = p_copy_id
    returning * into rec;
  insert into public.copy_events (household_id, copy_id, actor_id, kind)
  values (rec.household_id, rec.id, auth.uid(), 'archived');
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
  values (rec.household_id, rec.id, auth.uid(), 'restored');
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
        updated_by = auth.uid(),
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
    values (p_household_id, auth.uid(), p_album_id)
    on conflict do nothing;
  else
    delete from public.favorites
      where household_id = p_household_id and user_id = auth.uid() and album_id = p_album_id;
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
