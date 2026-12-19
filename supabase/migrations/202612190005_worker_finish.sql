create or replace function public.worker_finish_job(p_job_id bigint, p_lease_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.jobs;
begin
  select * into job from private.jobs where id = p_job_id for update;
  if job.id is null or job.lease_token is distinct from p_lease_token or job.state <> 'leased' then
    return false;
  end if;
  update private.jobs set state = 'succeeded' where id = p_job_id;
  return true;
end;
$$;

revoke all on function public.worker_finish_job(bigint, uuid) from public, anon, authenticated;
grant execute on function public.worker_finish_job(bigint, uuid) to service_role;
