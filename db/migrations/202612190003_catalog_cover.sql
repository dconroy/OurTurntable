-- Both callers supply a text MBID. Resolve it as a UUID and allow a later
-- lookup to fill missing artwork without changing an existing edition.
create function private.catalog_reference(
  hid uuid, aid uuid, provider_id uuid, release_year_value integer,
  barcode text, catalog_no text, tracklist jsonb, cover text
) returns public.releases
language plpgsql security invoker set search_path = ''
as $$
declare
  rel public.releases;
  art text := nullif(btrim(cover), '');
  digits text := regexp_replace(barcode, '\D', '', 'g');
begin
  perform 1 from public.albums where household_id = hid and id = aid for update;
  if not found then perform private.raise_app('not_found', 'Not found'); end if;

  select * into rel from public.releases
   where household_id = hid and album_id = aid and provider_release_id = provider_id;
  if not found then
    insert into public.releases (
      household_id, album_id, source, provider_release_id, release_year,
      barcode_raw, barcode_gtin14, catalog_number, format, fetched_at
    ) values (
      hid, aid, 'musicbrainz', provider_id, nullif(release_year_value, 0),
      nullif(btrim(barcode), ''),
      case when length(digits) between 1 and 14 then lpad(digits, 14, '0') end,
      nullif(btrim(catalog_no), ''), 'vinyl', now()
    ) returning * into rel;
    perform private.insert_tracks(hid, rel.id, tracklist);
  end if;

  update public.albums
     set reference_release_id = coalesce(reference_release_id, rel.id),
         artwork_ref = coalesce(artwork_ref, art),
         updated_at = now(), version = version + 1
   where household_id = hid and id = aid
     and (reference_release_id is null or (artwork_ref is null and art is not null));
  return rel;
end;
$$;
revoke all on function private.catalog_reference(uuid,uuid,uuid,integer,text,text,jsonb,text)
  from public, anon, authenticated, service_role;

create or replace function public.attach_catalog_release(
  p_household_id uuid, p_album_id uuid, p_provider_release_id text,
  p_release_year integer, p_barcode_raw text, p_catalog_number text,
  p_tracks jsonb, p_artwork_ref text
) returns public.releases
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_household_id);
  return private.catalog_reference(p_household_id, p_album_id, p_provider_release_id::uuid,
    p_release_year, p_barcode_raw, p_catalog_number, p_tracks, p_artwork_ref);
end;
$$;

create or replace function public.worker_apply_enrichment(
  p_copy_id uuid, p_provider_release_id text, p_release_year integer,
  p_barcode_raw text, p_catalog_number text, p_tracks jsonb, p_artwork_ref text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  item public.copies;
  rel public.releases;
begin
  select * into item from public.copies where id = p_copy_id;
  if not found then return null; end if;
  rel := private.catalog_reference(item.household_id, item.album_id, p_provider_release_id::uuid,
    p_release_year, p_barcode_raw, p_catalog_number, p_tracks, p_artwork_ref);
  return rel.id;
end;
$$;
-- CREATE OR REPLACE preserves the original member and worker grants.
