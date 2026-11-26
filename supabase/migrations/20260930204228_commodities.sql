-- Conceptual commodity != market instrument != compact published observations.
create table public.commodities (
  slug text primary key,
  canonical_symbol text not null unique,
  family text not null check (family in ('precious','energy','industrial','strategic'))
);
insert into public.commodities values
  ('gold','GOLD','precious'),('silver','SILVER','precious'),('wti','WTI','energy'),
  ('brent','BRENT','energy'),('natural-gas','NATURAL_GAS','energy'),
  ('copper','COPPER','industrial'),('uranium','URANIUM','strategic'),('lithium','LITHIUM','strategic');
create table public.commodity_instruments (
  id text primary key,
  commodity_slug text not null references public.commodities(slug),
  provider text not null,
  provider_symbol text not null,
  instrument_type text not null check (instrument_type in ('SPOT','FUTURE','CONTINUOUS_FUTURE','BENCHMARK','INDEX','PROXY')),
  currency text not null,
  price_unit text not null,
  frequency text not null check (frequency in ('daily','monthly')),
  metadata jsonb not null,
  unique(provider,provider_symbol,frequency)
);
create table public.commodity_price_series (
  instrument_id text primary key references public.commodity_instruments(id),
  observations jsonb not null check (jsonb_typeof(observations) = 'array'),
  provenance jsonb not null,
  retrieved_at timestamptz not null,
  as_of date not null
);
alter table public.commodities enable row level security;
alter table public.commodity_instruments enable row level security;
alter table public.commodity_price_series enable row level security;
create policy commodity_read on public.commodities for select to anon, authenticated using (true);
create policy commodity_instrument_read on public.commodity_instruments for select to anon, authenticated using (true);
create policy commodity_series_read on public.commodity_price_series for select to anon, authenticated using (true);
grant select on public.commodities, public.commodity_instruments, public.commodity_price_series to anon, authenticated;
grant all on public.commodities, public.commodity_instruments, public.commodity_price_series to service_role;
