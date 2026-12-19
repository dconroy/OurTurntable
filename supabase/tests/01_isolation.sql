begin;
select plan(6);

select ok(
  not has_table_privilege('anon', 'public.albums', 'select'),
  'anon cannot select albums'
);

select ok(
  not has_table_privilege('anon', 'public.copies', 'select'),
  'anon cannot select copies'
);

select ok(
  not has_function_privilege('anon', 'public.search_library(uuid, text, text, integer, integer)', 'execute'),
  'anon cannot search a library'
);

select ok(
  not has_function_privilege('authenticated', 'public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text)', 'execute'),
  'authenticated cannot apply worker enrichment'
);

select ok(
  has_function_privilege('service_role', 'public.worker_apply_enrichment(uuid, text, integer, text, text, jsonb, text)', 'execute'),
  'service_role can apply worker enrichment'
);

select ok(
  (select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'attach_catalog_release'),
  'attach_catalog_release is security definer'
);

select * from finish();
rollback;
