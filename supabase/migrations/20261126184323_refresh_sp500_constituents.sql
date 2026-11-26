-- November 8 snapshot. S&P DJI effective dates: 2026-10-01, 2026-10-06, 2026-11-04.
-- Existing installations are upgraded in place. A fresh database uses the updated seed.
do $migration$
declare
  dataset uuid := '6ab91d57-3f28-5203-9653-b98826b5aa20';
  sp500 uuid := 'b2b5ef57-653e-55b8-a912-02a86660100f';
begin
  if not exists (select 1 from public.datasets where id = dataset and source_revision = '1376729338') then
    return;
  end if;

  insert into public.companies (id, name, slug, cik, sub_industry_id, hq_city, hq_region, hq_country_code, founded_year, dataset_id)
  values
  ('73d9d7c1-3b99-5d33-8099-9ecb13176257', 'Twilio', 'twilio', '0001447669', '6a232d76-23b4-59ae-bd54-8f0a4364f7da', 'San Francisco', 'California', 'US', 2008, '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('33e5107b-8180-5d0d-9eea-a176a66429e5', 'Okta, Inc.', 'okta-inc', '0001660134', 'c90ea011-7b19-57cd-a813-33e2c759ea55', 'San Francisco', 'California', 'US', 2009, '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('bcb0bcbe-9346-576e-8cbe-0e915000d457', 'Vylor', 'vylor', '0002128626', '0f81d203-edc2-5554-aef6-9af8fcd2c1e3', 'Johnston', 'Iowa', 'US', 2026, '6ab91d57-3f28-5203-9653-b98826b5aa20')
  on conflict (id) do nothing;

  insert into public.securities (id, company_id, exchange_id, ticker, name, currency, share_class, security_type, is_primary, dataset_id)
  values
  ('b5655b86-6a9a-5e77-a654-451f93959674', '73d9d7c1-3b99-5d33-8099-9ecb13176257', 'e268b8e9-3285-5eba-b32d-330461e644b2', 'TWLO', 'Twilio', 'USD', null, 'common_stock', true, '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('e5988319-d69a-5cb9-a56b-7100b9a5def9', '33e5107b-8180-5d0d-9eea-a176a66429e5', 'cb5ca7e6-51f5-5bc0-ba67-dfc9b3ee9f79', 'OKTA', 'Okta, Inc.', 'USD', null, 'common_stock', true, '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('85acc971-8412-52b1-b616-2643fd6e8190', 'bcb0bcbe-9346-576e-8cbe-0e915000d457', 'e268b8e9-3285-5eba-b32d-330461e644b2', 'VYLR', 'Vylor', 'USD', null, 'common_stock', true, '6ab91d57-3f28-5203-9653-b98826b5aa20')
  on conflict (id) do nothing;

  update public.index_constituents as membership
    set removed_on = exits.effective_date
    from (values ('CTVA', date '2026-10-06'), ('WBD', date '2026-10-06'), ('KVUE', date '2026-11-04')) as exits(ticker, effective_date)
    join public.securities as security using (ticker)
    where membership.index_id = sp500 and membership.security_id = security.id and membership.removed_on is null;

  insert into public.index_constituents (id, index_id, security_id, added_on, dataset_id)
  values
  ('80628258-8e03-5264-9be4-53757cb72d14', 'b2b5ef57-653e-55b8-a912-02a86660100f', 'b5655b86-6a9a-5e77-a654-451f93959674', '2026-10-06', '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('ea7cc8b3-66b9-58b2-b25c-f5546db1bd9a', 'b2b5ef57-653e-55b8-a912-02a86660100f', 'e5988319-d69a-5cb9-a56b-7100b9a5def9', '2026-11-04', '6ab91d57-3f28-5203-9653-b98826b5aa20'),
  ('511f477c-1a79-5279-8a6b-a44e800bda0a', 'b2b5ef57-653e-55b8-a912-02a86660100f', '85acc971-8412-52b1-b616-2643fd6e8190', '2026-10-01', '6ab91d57-3f28-5203-9653-b98826b5aa20')
  on conflict (index_id, security_id) where removed_on is null do nothing;

  -- Update the listing in place so historical observations remain attached to the same security.
  update public.securities as security
    set ticker = 'SKYD', name = 'Skydance', exchange_id = (select id from public.exchanges where mic = 'XNYS')
    where security.id = 'ad872606-500c-51cb-8f62-492916d3dea6' and security.ticker = 'PSKY';
  update public.companies set name = 'Skydance', slug = 'skydance', hq_city = 'New York City', hq_region = 'New York'
    where id = 'b7306577-ecfb-5609-a312-35d8bf42bbab';

  update public.securities as security
    set exchange_id = venue.id
    from (values ('DPZ', 'XNAS'), ('EVRG', 'XNAS'), ('EXPD', 'XNYS')) as transfers(ticker, mic)
    join public.exchanges as venue using (mic)
    where security.ticker = transfers.ticker and security.dataset_id = dataset;

  update public.companies set name = 'McKesson', slug = 'mckesson' where id = 'de912f38-aa81-588d-ab56-6b5e91e7405a';
  update public.companies set name = 'ResMed' where id = '2f202030-2b7b-5290-afcb-6618f17abd0b';
  update public.securities set name = 'McKesson' where id = '2ad97060-bc56-5439-ad51-93b29541bcd4';
  update public.securities set name = 'ResMed' where id = '90f0f61b-5fcf-54a0-b9b1-14bd5eeb24ef';

  if (select count(*) from public.index_constituents where index_id = sp500 and removed_on is null) <> 503 then
    raise exception 'The updated S&P 500 snapshot must contain 503 active listings';
  end if;

  update public.datasets
    set source_revision = '1384572480',
        source_revision_at = '2026-11-08T23:01:02Z',
        source_url = 'https://en.wikipedia.org/w/index.php?oldid=1384572480',
        sha256 = 'c2d80d1e5c354011fd7be4e3ecfddf8551f486270e165de980e053fffcfb56dd',
        retrieved_at = '2026-11-26T18:42:30.489Z'
    where id = dataset;
end
$migration$;
