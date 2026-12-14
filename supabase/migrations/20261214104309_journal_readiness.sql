CREATE OR REPLACE FUNCTION public.ig_intelligence_admin(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a text=coalesce(p->>'action','status'); cfg ig_private.intelligence_settings; can_leads boolean; days int;
begin
 if not ig_private.allowed('content.publish') or not ig_private.scope_allowed('corporate','publish') then
  raise exception 'Publication administration required' using errcode='42501';
 end if;
 can_leads=ig_private.allowed('enquiries.manage');
 if a in ('settings','queue') then
  select * into strict cfg from ig_private.intelligence_settings where id for update;
  if a='queue' then
   if not cfg.enabled then raise exception 'Enable the schedule first';end if;
   if cfg.next_at<=now() then raise exception 'This release is already due';end if;
   -- An explicit request can bring the next release forward. Keep a
   -- completed lead attached to the new time instead of discarding it.
   update ig_private.perspective_queue set due=now() where slot=0;
   update ig_private.intelligence_settings set next_at=now(),attempts=0 where id;
  else
   days=(p->>'cadence_days')::int;
   if days is null or days not in (7,14) or jsonb_typeof(p->'enabled') is distinct from 'boolean' or length(coalesce(p->>'preferred_topic',''))>200 then raise exception 'Invalid editorial schedule';end if;
   if (cfg.enabled,cfg.cadence_days,cfg.preferred_topic) is distinct from ((p->>'enabled')::boolean,days,trim(coalesce(p->>'preferred_topic',''))) then
    update ig_private.perspective_runs set status='held',finished_at=now(),error='Schedule changed by staff'
   where status='researching' or (status='ready' and id in (select run_id from ig_private.perspective_queue where slot=0));
    update ig_private.intelligence_settings set enabled=(p->>'enabled')::boolean,cadence_days=days,preferred_topic=trim(coalesce(p->>'preferred_topic','')),attempts=0,
    next_at=case when not cfg.enabled then now() when days<>cfg.cadence_days then (date_trunc('week',now() at time zone 'Asia/Kolkata')+make_interval(days=>days,hours=>9)) at time zone 'Asia/Kolkata' else cfg.next_at end where id;
   end if;
  end if;
  insert into public.ig_audit(actor_id,action,entity_id) values(auth.uid(),'intelligence.'||a,'perspectives');
 elsif a<>'status' then raise exception 'Unknown action';end if;
 return jsonb_build_object(
  'settings',(select to_jsonb(s)-'id'-'attempts' from ig_private.intelligence_settings s where id),
  'inventory',jsonb_build_object(
   'target',3,
   'items',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'lane',b.slot,'title',r.title,
      'stage',r.diagnostics->>'stage','ready',r.status='ready' and b.valid_until>now(),
      'valid_until',b.valid_until,'ready_at',b.ready_at,
      'images',(select count(*) from ig_private.perspective_frames f where f.run_id=b.run_id),
      'pdf',b.proof is not null)
      order by b.slot,b.ready_at),'[]'::jsonb)
    from ig_private.perspective_queue b join ig_private.perspective_runs r on r.id=b.run_id),
   'last',(select jsonb_build_object('title',pc.title,'slug',pc.slug,'published_at',pc.published_at,
       'reserve',r.diagnostics->'released_from_reserve') from ig_private.perspective_runs r
      join public.ig_public_content pc on pc.id=r.content_id where r.status='published' order by pc.published_at desc limit 1)),
  'runs',(select coalesce(jsonb_agg(to_jsonb(r) order by started_at desc),'[]') from (select status,started_at,finished_at,title,error,candidates,selection_reason,diagnostics from ig_private.perspective_runs order by started_at desc limit 40) r),
  'reports',case when can_leads then (select coalesce(jsonb_agg(to_jsonb(d) order by period_start desc),'[]') from (select period_start,recipient,status from ig_private.gullu_reports order by period_start desc limit 30) d) else '[]'::jsonb end,
  'conversations',case when can_leads then (select coalesce(jsonb_agg(to_jsonb(c) order by created_at desc),'[]') from (select session_id,question,answer,practice_interest,follow_up,created_at,enquiry_id from ig_private.gullu_turns order by created_at desc limit 100) c) else '[]'::jsonb end);
end $function$;
