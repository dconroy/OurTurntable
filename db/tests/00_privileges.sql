do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname <> 'schema_migrations'
      and not c.relrowsecurity
  ) then
    raise exception 'every public table has RLS enabled';
  end if;

  if exists (
    select 1
    from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee in ('anon', 'authenticated')
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ) then
    raise exception 'browser roles have no write grants on public tables';
  end if;

  if has_function_privilege('anon', 'public.create_household(text)', 'execute') then
    raise exception 'anon cannot create a household';
  end if;

  if not has_function_privilege('authenticated', 'public.create_household(text)', 'execute') then
    raise exception 'authenticated can create a household';
  end if;

  if has_function_privilege('authenticated', 'public.worker_claim_job(integer)', 'execute') then
    raise exception 'authenticated cannot claim worker jobs';
  end if;

  if not has_function_privilege('service_role', 'public.worker_claim_job(integer)', 'execute') then
    raise exception 'service_role can claim worker jobs';
  end if;

  if not (
    select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'create_household'
  ) then
    raise exception 'create_household is security definer';
  end if;

  if not (
    select proconfig::text like '%search_path=%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'create_household'
  ) then
    raise exception 'create_household pins search_path';
  end if;

  if has_table_privilege('anon', 'public.albums', 'select') then
    raise exception 'anon cannot select albums';
  end if;

  if has_table_privilege('anon', 'public.copies', 'select') then
    raise exception 'anon cannot select copies';
  end if;

  if has_function_privilege('anon', 'public.search_library(uuid, text, text, integer, integer)', 'execute') then
    raise exception 'anon cannot search a library';
  end if;

  if has_function_privilege('authenticated', 'public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text)', 'execute') then
    raise exception 'authenticated cannot apply worker enrichment';
  end if;

  if not has_function_privilege('service_role', 'public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text)', 'execute') then
    raise exception 'service_role can apply worker enrichment';
  end if;

  if not (
    select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'attach_catalog_release'
  ) then
    raise exception 'attach_catalog_release is security definer';
  end if;

  if has_table_privilege('authenticated', 'public.users', 'select') then
    raise exception 'authenticated cannot select users';
  end if;

  if has_table_privilege('authenticated', 'public.sessions', 'select') then
    raise exception 'authenticated cannot select sessions';
  end if;
end $$;
