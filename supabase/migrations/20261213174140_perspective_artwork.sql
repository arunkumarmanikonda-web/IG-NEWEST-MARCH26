-- A worker lease is shorter than a publication cycle. Keep the checked article
-- and completed images between invocations, outside the editorial/public JSON.
create table ig_private.perspective_art_jobs(
  run_id uuid primary key references ig_private.perspective_runs(id) on delete cascade,
  article jsonb not null,
  plan jsonb,
  lease uuid,
  expires_at timestamptz,
  steps int not null default 0,
  attempts int[] not null default array[0,0,0,0],
  feedback jsonb not null default '{}'::jsonb
);
create table ig_private.perspective_frames(
  run_id uuid not null references ig_private.perspective_runs(id),
  slot smallint not null check(slot between 0 and 3),
  jpeg bytea not null check(octet_length(jpeg) between 4096 and 700000 and substring(jpeg from 1 for 3)=decode('ffd8ff','hex')),
  sha text generated always as (encode(sha256(jpeg),'hex')) stored unique,
  primary key(run_id,slot)
);
alter table ig_private.perspective_frames enable row level security;
alter table ig_private.perspective_art_jobs enable row level security;
revoke all on ig_private.perspective_frames,ig_private.perspective_art_jobs from public,anon,authenticated;

-- Cancelled and held drafts must never leak orphan artwork. Keep the published
-- set for the full life of the article, including membership-only retirement.
create function ig_private.close_perspective_art() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from ig_private.perspective_art_jobs where run_id=new.id;
  if new.status='held' then delete from ig_private.perspective_frames where run_id=new.id;end if;
  return new;
end $$;
revoke all on function ig_private.close_perspective_art() from public,anon,authenticated;
create trigger close_perspective_art after update of status on ig_private.perspective_runs
for each row when(old.status='researching' and new.status in ('published','held'))
execute function ig_private.close_perspective_art();

CREATE OR REPLACE FUNCTION public.ig_perspective_worker(secret text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg ig_private.intelligence_settings; r ig_private.perspective_runs; item public.ig_content;
 a text=p->>'action'; article jsonb=p->'article'; cycle timestamptz; pd jsonb; slug_base text;
 job ig_private.perspective_art_jobs; payload bytea; idx int; manifest jsonb; frame jsonb;
begin
 if ig_private.integration_server(secret) is not true then raise exception 'Server required' using errcode='42501';end if;
 -- The website first authorises the actual article via the normal RLS reader.
 -- A content id and hash are also checked here. The only draft reader is the
 -- currently leased worker preparing its visual proof.
 if a='read_frame' then
  select f.jpeg into payload from ig_private.perspective_frames f
    join ig_private.perspective_runs pr on pr.id=f.run_id
    join public.ig_public_content pc on pc.id=pr.content_id and pc.kind='article'
    where pr.status='published' and pc.id=(p->>'content_id')::uuid
    and pc.published_at<=now() and f.slot=(p->>'slot')::integer and f.sha=p->>'sha'
    and pc.public_data->'artwork'->'frames'->(f.slot::integer)->>'sha'=f.sha;
  return to_jsonb(encode(payload,'base64'));
 end if;
 select * into strict cfg from ig_private.intelligence_settings where id for update;
 cycle=(date_trunc('week',now() at time zone 'Asia/Kolkata')+make_interval(days=>cfg.cadence_days,hours=>9)) at time zone 'Asia/Kolkata';
 if a='claim' then
  if not cfg.enabled or cfg.next_at>now() then return null;end if;
  select j.* into job from ig_private.perspective_art_jobs j
    join ig_private.perspective_runs pr on pr.id=j.run_id where pr.status='researching'
    order by pr.started_at limit 1 for update of j;
  if job.run_id is not null then
   if job.expires_at>now() then return null;end if;
   if job.steps>=10 then
    update ig_private.perspective_runs set status='held',finished_at=now(),error='Artwork retry limit reached' where id=job.run_id;
    update ig_private.intelligence_settings set attempts=0,next_at=((current_date+1)+time '09:00') at time zone 'Asia/Kolkata' where id;
    return jsonb_build_object('art_held',true);
   end if;
   update ig_private.perspective_art_jobs set lease=gen_random_uuid(),steps=steps+1,expires_at=now()+interval '6 minutes'
     where run_id=job.run_id returning * into job;
   update ig_private.intelligence_settings set next_at=job.expires_at where id;
   return jsonb_build_object('stage','art','run_id',job.run_id,'lease',job.lease,'article',job.article,
    'plan',job.plan,'attempts',job.attempts,'steps',job.steps,'feedback',job.feedback,
    'frames',(select coalesce(jsonb_agg(jsonb_build_object('slot',f.slot,'sha',f.sha) order by f.slot),'[]'::jsonb)
        from ig_private.perspective_frames f where f.run_id=job.run_id));
  end if;
  update ig_private.perspective_runs set status='held',finished_at=now(),error='Worker lease expired' where status='researching';
  if cfg.attempts>=3 then
   update ig_private.intelligence_settings set attempts=0,next_at=((current_date+1)+time '09:00') at time zone 'Asia/Kolkata' where id; return null;
  end if;
  insert into ig_private.perspective_runs(status) values('researching') returning * into r;
  update ig_private.intelligence_settings set next_at=now()+interval '7 minutes',attempts=attempts+1 where id;
  return jsonb_build_object('run_id',r.id,'cadence_days',cfg.cadence_days,'preferred_topic',cfg.preferred_topic,
   'recent_titles',(select coalesce(jsonb_agg(title),'[]') from (select title from public.ig_public_content where kind='article' order by published_at desc limit 35) articles),
   'popular_practices',(select coalesce(jsonb_agg(interest),'[]') from (select practice_interest interest from ig_private.gullu_turns where created_at>now()-interval '30 days' group by practice_interest having count(distinct session_id)>=3 order by count(*) desc limit 4) top));
 end if;
 select * into r from ig_private.perspective_runs where id=(p->>'run_id')::uuid and status='researching' for update;
 if r.id is null then return null;end if;
 select * into job from ig_private.perspective_art_jobs where run_id=r.id for update;
 if job.run_id is not null and (job.lease is null or job.lease is distinct from (p->>'lease')::uuid or job.expires_at<=now())
 then raise exception 'Artwork lease expired';end if;
 if a='queue_art' then
   if job.run_id is not null or not cfg.enabled or cfg.next_at<now() or
      coalesce(article#>>'{verification,report}','') !~ '^VERIFIED' or
      coalesce(jsonb_array_length(article->'sections'),0) not between 5 and 7 or
      coalesce(jsonb_array_length(article->'sources'),0)<2 then raise exception 'Verified draft required';end if;
   insert into ig_private.perspective_art_jobs(run_id,article) values(r.id,article);
   update ig_private.perspective_runs set title=article->>'title',diagnostics='{"stage":"illustration planning"}'::jsonb where id=r.id;
   update ig_private.intelligence_settings set next_at=now() where id;
   return 'true'::jsonb;
 end if;
 if a in ('plan_art','begin_frame','save_frame','proof_frame','revise_art','continue_art','publish') then
   if job.run_id is null or not cfg.enabled then raise exception 'Illustrated edition required';end if;
   article=job.article;
   if a='plan_art' then
     if job.plan is not null or coalesce(jsonb_array_length(p#>'{plan,scenes}'),0)<>4 or octet_length((p->'plan')::text)>12000 then raise exception 'Invalid illustration plan';end if;
     update ig_private.perspective_art_jobs set plan=p->'plan' where run_id=r.id;
     return 'true'::jsonb;
   end if;
   if a='continue_art' then
     update ig_private.perspective_art_jobs set lease=null,expires_at=null where run_id=r.id;
     update ig_private.intelligence_settings set next_at=now() where id;
     update ig_private.perspective_runs set diagnostics=jsonb_build_object('stage',left(p->>'stage',120),
       'complete',(select count(*) from ig_private.perspective_frames f where f.run_id=r.id)) where id=r.id;
     return 'true'::jsonb;
   end if;
   if job.plan is null then raise exception 'Artwork plan required';end if;
   if a in ('begin_frame','save_frame','proof_frame','revise_art') then
     idx=(p->>'slot')::int;
     if idx is null or idx not between 0 and 3 then raise exception 'Invalid frame';end if;
     if a='proof_frame' then
       return (select to_jsonb(encode(f.jpeg,'base64')) from ig_private.perspective_frames f where f.run_id=r.id and f.slot=idx);
     elsif a='revise_art' then
       delete from ig_private.perspective_frames where run_id=r.id and slot=idx;
       update ig_private.perspective_art_jobs set feedback=jsonb_set(feedback,array[idx::text],to_jsonb(left(p->>'reason',300))) where run_id=r.id;
     elsif a='begin_frame' then
       if job.attempts[idx+1]>=2 or exists(select 1 from ig_private.perspective_frames where run_id=r.id and slot=idx)
       then raise exception 'Frame attempt unavailable';end if;
       update ig_private.perspective_art_jobs set attempts[idx+1]=attempts[idx+1]+1 where run_id=r.id;
     else
       if job.attempts[idx+1]<1 then raise exception 'Frame not started';end if;
       insert into ig_private.perspective_frames(run_id,slot,jpeg) values(r.id,idx,decode(p->>'jpeg','base64'));
     end if;
     return 'true'::jsonb;
   end if;
   if a='publish' then
     manifest=p->'artwork';
     if p->>'review' is distinct from 'approved' or manifest->>'version' is distinct from '1'
       or coalesce(jsonb_array_length(manifest->'frames'),0)<>4 or
        (select count(*) from ig_private.perspective_frames f where f.run_id=r.id)<>4
       then raise exception 'All four approved images are required';end if;
     for idx in 0..3 loop
       frame=manifest->'frames'->idx;
       if not exists(select from ig_private.perspective_frames f where f.run_id=r.id and f.slot=idx and f.sha=frame->>'sha')
         or coalesce(length(frame->>'alt'),0) not between 5 and 200
         or coalesce(length(frame->>'caption'),0) not between 5 and 240
         or (frame->>'section')::int is distinct from (array[-1,0,jsonb_array_length(article->'sections')/2,jsonb_array_length(article->'sections')-1])[idx+1]
       then raise exception 'Illustration mismatch';end if;
     end loop;
   end if;
 end if;
 if a='hold' then
  update ig_private.perspective_runs set status='held',finished_at=now(),error=left(coalesce(p->>'error','Evidence review incomplete'),400),diagnostics=case when jsonb_typeof(p->'diagnostics')='object' and octet_length((p->'diagnostics')::text)<=100000 then p->'diagnostics' else null end where id=r.id;
  update ig_private.intelligence_settings set next_at=case when attempts>=3 or job.run_id is not null then ((current_date+1)+time '09:00') at time zone 'Asia/Kolkata' else now()+interval '30 minutes' end,
   attempts=case when attempts>=3 or job.run_id is not null then 0 else attempts end where id;return null;
 end if;
 if a is distinct from 'publish' or not cfg.enabled or cfg.next_at<now() then raise exception 'Run cannot publish';end if;
 if jsonb_typeof(article->'sources') is distinct from 'array' or jsonb_array_length(article->'sources')<2
 or jsonb_typeof(article->'sections') is distinct from 'array' or jsonb_array_length(article->'sections')<2
 or jsonb_typeof(article->'verification') is distinct from 'object' or coalesce(article#>>'{verification,report}','') !~ '^VERIFIED'
 or coalesce(length(article->>'title'),0) not between 5 and 180 or coalesce(length(article->>'body'),0)<150 then raise exception 'Incomplete article';end if;
 if exists(select 1 from public.ig_public_content where kind='article' and lower(title)=lower(article->>'title')) then raise exception 'This perspective is already published';end if;
 slug_base=trim(both '-' from regexp_replace(lower(left(article->>'title',88)),'[^a-z0-9]+','-','g'));
 slug_base=coalesce(nullif(slug_base,''),'perspective')||'-'||left(r.id::text,8);
 pd=jsonb_build_object('artwork',manifest,'engine','perspectives','sector',article->>'practice','sections',article->'sections','sources',article->'sources','image','/images/journal/'||slug_base||'/0-'||(manifest#>>'{frames,0,sha}')||'.jpg');
 insert into public.ig_content(kind,slug,title,summary,body,seo_title,seo_description,public_data,status,published_version)
 values('article',slug_base,article->>'title',article->>'summary',article->>'body',left(article->>'title',90),left(article->>'summary',200),pd,'published',1) returning * into item;
 insert into public.ig_content_revisions(content_id,version,snapshot) values(item.id,item.version,to_jsonb(item));
 insert into public.ig_public_content(id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version)
 values(item.id,item.kind,item.slug,item.title,item.summary,item.body,item.seo_title,item.seo_description,item.public_data,item.version);
 update ig_private.perspective_runs set status='published',finished_at=now(),diagnostics=jsonb_build_object('stage','illustrated','model',job.plan->>'model','attempts',job.attempts),content_id=item.id,title=item.title,verification=article->'verification',candidates=article->'candidates',selection_reason=article->>'selectionReason' where id=r.id;
 update ig_private.intelligence_settings set attempts=0,next_at=cycle where id;
 insert into public.ig_audit(action,entity_id,detail) values('perspectives.auto_published',item.id::text,jsonb_build_object('run_id',r.id));
 return jsonb_build_object('slug',item.slug);
end $function$;
notify pgrst, 'reload schema';
