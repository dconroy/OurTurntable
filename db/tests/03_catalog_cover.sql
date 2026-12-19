do $$
declare
  helper text := 'private.catalog_reference(uuid,uuid,uuid,integer,text,text,jsonb,text)';
  worker text := 'public.worker_apply_enrichment(uuid,text,integer,text,text,jsonb,text)';
  attach text := 'public.attach_catalog_release(uuid,uuid,text,integer,text,text,jsonb,text)';
begin
  if has_function_privilege('authenticated', helper, 'execute')
    or has_function_privilege('anon', helper, 'execute')
    or has_function_privilege('authenticated', worker, 'execute')
    or has_function_privilege('anon', worker, 'execute')
    or not has_function_privilege('service_role', worker, 'execute')
    or has_function_privilege('anon', attach, 'execute')
    or not has_function_privilege('authenticated', attach, 'execute') then
    raise exception 'Unexpected catalog artwork privileges';
  end if;
end;
$$;
