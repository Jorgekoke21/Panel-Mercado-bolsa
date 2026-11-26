-- PSKY and SKYD are successive symbols for the same Class B shares.
-- Keep the old provider identifier for audit and verify the new symbol on the next sync.
with closed as (
  update public.security_identifiers as identifier
    set valid_to = date '2026-10-06'
    from public.securities as security
    where identifier.security_id = security.id and security.ticker = 'SKYD'
      and identifier.provider = 'alpaca' and identifier.symbol = 'PSKY' and identifier.valid_to is null
    returning identifier.security_id
)
insert into public.security_identifiers
  (security_id, provider, symbol, valid_from, source, verification_note)
select security_id, 'alpaca', 'SKYD', date '2026-10-06', 'manual',
  'NYSE transfer and symbol change, SEC accession 0001104659-26-115294'
from closed;
