-- A release-group cover is not evidence of a particular edition or pressing.
create function public.fill_album_cover(
  p_household_id uuid, p_album_id uuid, p_version integer, p_group_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_household_id);
  update public.albums
     set artwork_ref = 'https://coverartarchive.org/release-group/' || p_group_id::text || '/front-500',
         updated_at = now(), version = version + 1
   where household_id = p_household_id and id = p_album_id and version = p_version
     and artwork_ref is null and p_group_id is not null
     and (release_group_id is null or release_group_id = p_group_id);
  return found;
end;
$$;

revoke execute on function public.fill_album_cover(uuid,uuid,integer,uuid) from public, anon;
grant execute on function public.fill_album_cover(uuid,uuid,integer,uuid) to authenticated;
