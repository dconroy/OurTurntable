begin;

insert into public.users (id, email, password_hash, email_verified_at)
values
  ('11111111-1111-1111-1111-111111111111', 'owner-sql@example.com', 'x', now()),
  ('22222222-2222-2222-2222-222222222222', 'member-sql@example.com', 'x', now()),
  ('33333333-3333-3333-3333-333333333333', 'outsider-sql@example.com', 'x', now()),
  ('44444444-4444-4444-4444-444444444444', 'removed-sql@example.com', 'x', now());

insert into public.profiles (id, display_name)
values
  ('11111111-1111-1111-1111-111111111111', 'Owner'),
  ('22222222-2222-2222-2222-222222222222', 'Member'),
  ('33333333-3333-3333-3333-333333333333', 'Outsider'),
  ('44444444-4444-4444-4444-444444444444', 'Removed');

insert into public.user_preferences (user_id)
values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333'),
  ('44444444-4444-4444-4444-444444444444');

set local role authenticated;
select set_config('app.user_id', '11111111-1111-1111-1111-111111111111', true);
select public.create_household('SQL shelf');

reset role;
insert into public.memberships (household_id, user_id, role)
select id, '22222222-2222-2222-2222-222222222222', 'member' from public.households where name = 'SQL shelf';
insert into public.memberships (household_id, user_id, role)
select id, '44444444-4444-4444-4444-444444444444', 'member' from public.households where name = 'SQL shelf';

set local role authenticated;
select set_config('app.user_id', '11111111-1111-1111-1111-111111111111', true);
select public.add_copy(
  (select id from public.households where name = 'SQL shelf'),
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'credited',
  'The Buoys',
  'Night Ferry',
  1987,
  null,
  '[{"discNumber":1,"ordinal":1,"positionText":"A1","side":"A","title":"Harbor Lights","durationMs":null}]'::jsonb,
  'Drawer 3',
  null,
  null,
  null,
  null,
  null,
  null,
  null
);

reset role;
delete from public.memberships
where user_id = '44444444-4444-4444-4444-444444444444';

set local role authenticated;
select set_config('app.user_id', '22222222-2222-2222-2222-222222222222', true);
do $$
begin
  if (select count(*) from public.albums) <> 1 then
    raise exception 'member can read household albums';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('app.user_id', '33333333-3333-3333-3333-333333333333', true);
do $$
begin
  if (select count(*) from public.albums) <> 0 then
    raise exception 'outsider cannot read household albums';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('app.user_id', '44444444-4444-4444-4444-444444444444', true);
do $$
begin
  if (select count(*) from public.albums) <> 0 then
    raise exception 'removed member cannot read household albums';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('app.user_id', '11111111-1111-1111-1111-111111111111', true);
do $$
begin
  if (select count(*) from public.albums) <> 1 then
    raise exception 'owner can read household albums';
  end if;
end $$;

rollback;
