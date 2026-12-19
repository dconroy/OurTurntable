-- Membership insert already bumps household_revisions. Creating a household
-- must not insert a second revision row.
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
