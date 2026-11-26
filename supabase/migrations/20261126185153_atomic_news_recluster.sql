-- Rebuild one historical group in a transaction. Preserve the original URL and every article.
create function public.recluster_news_event(source_event uuid, expected_version text, groups jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  original public.news_events;
  item jsonb;
  event_row public.news_events;
  event_ids uuid[];
  article_ids bigint[];
  assigned_ids bigint[];
begin
  select * into strict original from public.news_events where id = source_event for update;
  if original.rule_version <> expected_version then
    raise exception 'The event changed since the repair was planned';
  end if;

  select array_agg(id order by id) into article_ids from public.news_articles where event_id = source_event;
  select array_agg(article.value::bigint order by article.value::bigint)
    into assigned_ids
    from jsonb_array_elements(groups) as grouping(item)
    cross join lateral jsonb_array_elements_text(grouping.item->'articles') as article(value);
  select array_agg((grouping.item->'event'->>'id')::uuid)
    into event_ids from jsonb_array_elements(groups) as grouping(item);
  if article_ids is null or article_ids is distinct from assigned_ids
    or not source_event = any(event_ids)
    or cardinality(event_ids) <> (select count(distinct id) from unnest(event_ids) as x(id))
    or exists (select 1 from public.news_events where id = any(event_ids) and id <> source_event) then
    raise exception 'Invalid news partition';
  end if;

  delete from public.news_event_entities where event_id = source_event;
  delete from public.news_event_impacts where event_id = source_event;
  delete from public.ai_outputs where subject = 'event:' || source_event::text;

  for item in select value from jsonb_array_elements(groups) loop
    event_row := jsonb_populate_record(null::public.news_events, item->'event');
    if not (item->'articles' @> to_jsonb(array[event_row.representative_article_id])) then
      raise exception 'Representative article must belong to its group';
    end if;
    event_row.created_at := case when event_row.id = source_event then original.created_at else now() end;
    event_row.updated_at := now();
    insert into public.news_events select (event_row).*
      on conflict (id) do update set
        fingerprint = excluded.fingerprint,
        event_type = excluded.event_type,
        secondary_types = excluded.secondary_types,
        title = excluded.title,
        summary = excluded.summary,
        summary_origin = excluded.summary_origin,
        status_hint = excluded.status_hint,
        first_seen_at = excluded.first_seen_at,
        last_seen_at = excluded.last_seen_at,
        article_count = excluded.article_count,
        independent_sources = excluded.independent_sources,
        has_official_source = excluded.has_official_source,
        confidence = excluded.confidence,
        confidence_breakdown = excluded.confidence_breakdown,
        importance = excluded.importance,
        contradictory = excluded.contradictory,
        unconfirmed = excluded.unconfirmed,
        polarity = excluded.polarity,
        languages = excluded.languages,
        moves = excluded.moves,
        representative_article_id = excluded.representative_article_id,
        seed = excluded.seed,
        rule_version = excluded.rule_version;

    update public.news_articles
      set event_id = event_row.id
      where event_id = source_event and id in (select value::bigint from jsonb_array_elements_text(item->'articles'));

    insert into public.news_event_entities
      select * from jsonb_populate_recordset(null::public.news_event_entities, item->'links');
    insert into public.news_event_impacts
      (event_id, target, target_kind, channel, direction, strength, horizon, confidence, mechanism, rationale, path, relation_ids, origin)
      select event_id, target, target_kind, channel, direction, strength, horizon, confidence, mechanism, rationale, path, relation_ids, origin
      from jsonb_populate_recordset(null::public.news_event_impacts, item->'impacts');
  end loop;
end;
$$;

revoke all on function public.recluster_news_event(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.recluster_news_event(uuid, text, jsonb) to service_role;
