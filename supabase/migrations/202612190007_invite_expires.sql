-- RETURNS TABLE columns are PL/pgSQL variables, so unqualified expires_at
-- assignments collide with invitations.expires_at.
create or replace function public.issue_invite(p_household_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  email text := lower(btrim(p_email));
  raw bytea;
  tok text;
  inv public.invitations;
  pending_count integer;
begin
  perform private.require_owner(p_household_id);
  perform private.rate_limit('invite-issue:' || p_household_id::text, 20, interval '1 day');

  if email is null or email !~ '^[^@]+@[^@]+\.[^@]+$' then
    perform private.raise_app('invalid_input', 'Enter a valid email address');
  end if;

  select count(*) into pending_count
  from public.invitations i
  where i.household_id = p_household_id
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now();
  if pending_count >= 10 then
    perform private.raise_app('rate_limited', 'Too many pending invitations');
  end if;

  update public.invitations i
    set revoked_at = now(), revoked_by = uid
    where i.household_id = p_household_id
      and i.normalized_email = email
      and i.accepted_at is null
      and i.revoked_at is null;

  raw := extensions.gen_random_bytes(32);
  tok := rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=');

  insert into public.invitations (
    household_id, normalized_email, token_digest, created_by, expires_at
  ) values (
    p_household_id, email, extensions.digest(raw, 'sha256'), uid, now() + interval '72 hours'
  ) returning * into inv;

  invitation_id := inv.id;
  token := tok;
  expires_at := inv.expires_at;
  return next;
end;
$$;

create or replace function public.rotate_invite(p_invitation_id uuid)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitations;
  raw bytea;
  tok text;
begin
  select * into inv from public.invitations i where i.id = p_invitation_id;
  if inv.id is null then
    perform private.raise_app('not_found', 'Not found');
  end if;
  perform private.require_owner(inv.household_id);
  if inv.accepted_at is not null or inv.revoked_at is not null then
    perform private.raise_app('invite_invalid', 'This invitation can no longer be used');
  end if;

  raw := extensions.gen_random_bytes(32);
  tok := rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=');
  update public.invitations i
    set token_digest = extensions.digest(raw, 'sha256'),
        expires_at = now() + interval '72 hours'
    where i.id = inv.id
    returning * into inv;

  invitation_id := inv.id;
  token := tok;
  expires_at := inv.expires_at;
  return next;
end;
$$;
