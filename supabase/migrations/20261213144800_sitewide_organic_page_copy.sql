create or replace function ig_private.organic_copy() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('path',e.path,'revision',e.revision,
    'title',e.title,'description',e.description,'sourceTitle',e.original_title,'sourceDescription',e.original_description)), '[]'::jsonb)
  from ig_private.organic_tests e join ig_private.organic_targets t on t.path=e.path and t.revision=e.revision
    and e.title=t.test_title and e.description=t.test_description
  where (select enabled from ig_private.organic_settings where singleton)
    and (e.status='kept' or (e.status='testing' and (now() at time zone 'America/Los_Angeles')::date<=e.review_day+10))
$$;
create function ig_private.organic_page_copy(request_path text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('path',e.path,'revision',e.revision,
    'title',e.title,'description',e.description,'sourceTitle',e.original_title,'sourceDescription',e.original_description)), '[]'::jsonb)
  from ig_private.organic_tests e join ig_private.organic_targets t on t.path=e.path and t.revision=e.revision
    and e.title=t.test_title and e.description=t.test_description
  where e.path=request_path and (select enabled from ig_private.organic_settings where singleton)
    and (e.status='kept' or (e.status='testing' and (now() at time zone 'America/Los_Angeles')::date<=e.review_day+10))
$$;
create function public.ig_organic_page_copy(request_path text) returns jsonb
language sql stable security invoker set search_path='' as $$select ig_private.organic_page_copy(request_path)$$;
revoke all on function ig_private.organic_page_copy(text),public.ig_organic_page_copy(text) from public,anon,authenticated;
grant execute on function ig_private.organic_page_copy(text),public.ig_organic_page_copy(text) to anon,authenticated;
