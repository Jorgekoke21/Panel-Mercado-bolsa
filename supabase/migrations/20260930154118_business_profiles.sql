-- One current compact profile per ISSUER, never per share class. Full filings stay in local cache.
create table public.company_business_profiles (
  company_id uuid primary key references public.companies(id) on delete cascade,
  profile jsonb,
  status text not null default 'pending' check (status in ('pending','partial','ready','failed','unsupported')),
  checked_at timestamptz,
  last_error text check (length(last_error) <= 500),
  constraint business_profile_size check (profile is null or octet_length(profile::text) <= 98304),
  constraint business_profile_identity check (profile is null or coalesce((
    profile->>'companyId' = company_id::text and profile->>'version' = '1'
    and jsonb_typeof(profile->'sources') = 'array' and jsonb_typeof(profile->'sections') = 'object'
  ), false)),
  constraint business_profile_available check (status not in ('partial','ready') or profile is not null)
);
alter table public.company_business_profiles enable row level security;
create policy business_profiles_read on public.company_business_profiles for select to anon, authenticated using (true);
grant select on public.company_business_profiles to anon, authenticated;
grant all on public.company_business_profiles to service_role;
comment on table public.company_business_profiles is 'SEC narrative profile by issuer; source quotes and ES/EN. Max 96 KiB per issuer; immutable filing cache on local disk.';
notify pgrst, 'reload schema';
