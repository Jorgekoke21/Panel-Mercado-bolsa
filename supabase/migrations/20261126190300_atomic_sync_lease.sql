create function public.try_acquire_sync_lease(lease_name text, owner_id text, duration_ms integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  acquired timestamptz := clock_timestamp();
begin
  if duration_ms is null or duration_ms <= 0 then
    raise exception 'Lease duration must be positive';
  end if;
  insert into public.sync_leases as active (name, holder, acquired_at, expires_at)
  values (lease_name, owner_id, acquired, acquired + duration_ms * interval '1 millisecond')
  on conflict (name) do update set
    holder = excluded.holder,
    acquired_at = excluded.acquired_at,
    expires_at = excluded.expires_at
  where active.expires_at <= acquired or active.holder = owner_id;
  return found;
end;
$$;

revoke all on function public.try_acquire_sync_lease(text, text, integer) from public, anon, authenticated;
grant execute on function public.try_acquire_sync_lease(text, text, integer) to service_role;
