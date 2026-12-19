begin;
select plan(8);

select ok(
  (select bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'every public table has RLS enabled'
);

select ok(
  not exists (
    select 1
    from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee in ('anon', 'authenticated')
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ),
  'browser roles have no write grants on public tables'
);

select ok(
  not has_function_privilege('anon', 'public.create_household(text)', 'execute'),
  'anon cannot create a household'
);

select ok(
  has_function_privilege('authenticated', 'public.create_household(text)', 'execute'),
  'authenticated can create a household'
);

select ok(
  not has_function_privilege('authenticated', 'public.worker_claim_job(integer)', 'execute'),
  'authenticated cannot claim worker jobs'
);

select ok(
  has_function_privilege('service_role', 'public.worker_claim_job(integer)', 'execute'),
  'service_role can claim worker jobs'
);

select ok(
  (select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'create_household'),
  'create_household is security definer'
);

select ok(
  (select proconfig::text like '%search_path=%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'create_household'),
  'create_household pins search_path'
);

select * from finish();
rollback;
