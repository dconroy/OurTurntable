do $$
declare
  signature text := 'public.fill_album_cover(uuid,uuid,integer,uuid)';
begin
  if has_function_privilege('anon', signature, 'EXECUTE')
     or not has_function_privilege('authenticated', signature, 'EXECUTE') then
    raise exception 'unexpected cover RPC grants';
  end if;
end;
$$;
