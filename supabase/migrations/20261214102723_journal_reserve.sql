-- next_at is the release date, never a rendering lease. All pending material
-- stays outside the CMS, search, archive, sitemap, and public media routes.
alter table ig_private.perspective_runs drop constraint if exists perspective_runs_status_check;
alter table ig_private.perspective_runs add constraint perspective_runs_status_check
 check(status in ('researching','ready','published','held'));
create table ig_private.perspective_queue(
 run_id uuid primary key references ig_private.perspective_runs(id) on delete cascade,
 slot smallint not null check(slot between 0 and 3),
 due timestamptz not null,
 focus text,
 lease uuid, locked_until timestamptz,
 checkpoint jsonb check(octet_length(checkpoint::text)<480000),
 slug text unique, manifest jsonb, proof jsonb,
 ready_at timestamptz, valid_until timestamptz,
 check(ready_at is null or (manifest is not null and proof is not null and slug is not null and valid_until is not null))
);
create unique index perspective_one_draft_per_slot on ig_private.perspective_queue(slot) where ready_at is null;
alter table ig_private.perspective_queue enable row level security;
revoke all on table ig_private.perspective_queue from public,anon,authenticated;
create index if not exists perspective_recent_runs on ig_private.perspective_runs(started_at desc);
drop trigger close_perspective_art on ig_private.perspective_runs;
create or replace function ig_private.close_perspective_art() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from ig_private.perspective_queue where run_id=new.id;
 delete from ig_private.perspective_art_jobs where run_id=new.id;
 if new.status='held' then delete from ig_private.perspective_frames where run_id=new.id;end if;
 return new;
end $$;
create trigger close_perspective_art after update of status on ig_private.perspective_runs
for each row when(old.status in ('researching','ready') and new.status in ('published','held'))
execute function ig_private.close_perspective_art();

-- Retain already verified work when upgrading an active illustrator.
insert into ig_private.perspective_queue(run_id,slot,due,lease,locked_until,slug)
 select j.run_id,0,s.next_at,j.lease,j.expires_at,
   coalesce(nullif(trim(both '-' from regexp_replace(lower(left(j.article->>'title',88)),'[^a-z0-9]+','-','g')),''),'perspective')||'-'||left(j.run_id::text,8)
 from ig_private.perspective_art_jobs j join ig_private.perspective_runs r on j.run_id=r.id
 cross join ig_private.intelligence_settings s where s.id and r.status='researching';

-- The publication clock can run directly in Postgres, even during a provider
-- outage. A second worker contending for the same issue sees the advanced date.
create function ig_private.release_perspective() returns jsonb language plpgsql security invoker set search_path='' as $$
declare cfg ig_private.intelligence_settings; q ig_private.perspective_queue; job ig_private.perspective_art_jobs;
 article jsonb; manifest jsonb; slug_base text; pd jsonb; item public.ig_content; cycle timestamptz;
begin
 select * into cfg from ig_private.intelligence_settings where id for update;
 if not coalesce(cfg.enabled,false) then return null;end if;
 update ig_private.perspective_runs r set status='held',finished_at=now(),error='Expired or superseded before release'
 from ig_private.perspective_queue b where b.run_id=r.id and r.status='ready' and
   (b.valid_until<=now() or (b.slot=0 and b.due<>cfg.next_at) or
   exists(select from public.ig_public_content c where c.kind='article' and lower(c.title)=lower(r.title)));
 if cfg.next_at>now() then return null;end if;
 for q in select b.* from ig_private.perspective_queue b join ig_private.perspective_runs r on r.id=b.run_id
    where b.ready_at is not null and b.valid_until>now() and r.status='ready'
    order by (b.slot=0) desc, b.valid_until,b.ready_at for update of b loop
   select * into job from ig_private.perspective_art_jobs where run_id=q.run_id;
   article=job.article;manifest=q.manifest;slug_base=q.slug;
   if coalesce(article#>>'{verification,report}','') !~ '^VERIFIED[[:space:]]'
     or coalesce(q.proof->>'sha','') !~ '^[a-f0-9]{64}$'
     or (select count(*) from ig_private.perspective_frames f where f.run_id=q.run_id and
        f.sha=manifest->'frames'->(f.slot::int)->>'sha')<>4 then
     update ig_private.perspective_runs set status='held',error='Preflight integrity expired',finished_at=now() where id=q.run_id;
     continue;
   end if;
   cycle=(date_trunc('week',now() at time zone 'Asia/Kolkata')+make_interval(days=>cfg.cadence_days,hours=>9)) at time zone 'Asia/Kolkata';
 pd=jsonb_build_object('artwork',manifest,'engine','perspectives','sector',article->>'practice','sections',article->'sections','sources',article->'sources','image','/images/journal/'||slug_base||'/0-'||(manifest#>>'{frames,0,sha}')||'.jpg');
 insert into public.ig_content(kind,slug,title,summary,body,seo_title,seo_description,public_data,status,published_version)
 values('article',slug_base,article->>'title',article->>'summary',article->>'body',left(article->>'title',90),left(article->>'summary',200),pd,'published',1) returning * into item;
 insert into public.ig_content_revisions(content_id,version,snapshot) values(item.id,item.version,to_jsonb(item));
 insert into public.ig_public_content(id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version)
 values(item.id,item.kind,item.slug,item.title,item.summary,item.body,item.seo_title,item.seo_description,item.public_data,item.version);
   update ig_private.perspective_runs set status='published',finished_at=now(),
     diagnostics=diagnostics||jsonb_build_object('stage','published','scheduled',cfg.next_at,'released_from_reserve',q.slot<>0),
     content_id=item.id where id=q.run_id;
   update ig_private.intelligence_settings set attempts=0,next_at=cycle where id;
   insert into public.ig_audit(action,entity_id,detail) values('perspectives.auto_published',item.id::text,
     jsonb_build_object('run_id',q.run_id,'due',cfg.next_at,'reserve',q.slot<>0));
   -- If a standby was used, an unfinished news lead must not become a second issue.
   update ig_private.perspective_runs r set status='held',finished_at=now(),error='Slot already filled by verified reserve'
     from ig_private.perspective_queue b where r.id=b.run_id and b.slot=0;
   return jsonb_build_object('slug',item.slug);
 end loop;
 return null;
end $$;
revoke all on function ig_private.release_perspective() from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.ig_perspective_worker(secret text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg ig_private.intelligence_settings; r ig_private.perspective_runs; item public.ig_content;
 a text=p->>'action'; article jsonb=p->'article'; cycle timestamptz; pd jsonb; slug_base text;
 job ig_private.perspective_art_jobs; payload bytea; idx int; manifest_in jsonb; frame jsonb;
 q ig_private.perspective_queue; released jsonb; lane int; serial int; focus text;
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
 if a='claim' then
   if not cfg.enabled or p->>'queue_version' is distinct from '1' then return null;end if;
   released=ig_private.release_perspective();
   if released is not null then return released||'{"stage":"released","queue_version":1}'::jsonb;end if;
   -- A dead worker cannot strand other subjects or affect the release clock.
   update ig_private.perspective_runs rr set status='held',error='Preparation lease expired',finished_at=now()
     where rr.status='researching' and rr.started_at<now()-interval '7 minutes'
     and not exists(select from ig_private.perspective_queue b where b.run_id=rr.id);
   update ig_private.perspective_runs rr set status='held',error='Preparation attempt expired',finished_at=now()
    from ig_private.perspective_queue b left join ig_private.perspective_art_jobs j on b.run_id=j.run_id
    where rr.id=b.run_id and rr.status='researching' and coalesce(b.locked_until,'-infinity')<=now()
     and (j.steps>=10 or (j.run_id is null and b.lease is not null) or rr.started_at<now()-interval '3 hours');
   select b.* into q from ig_private.perspective_queue b
     where b.ready_at is null and b.lease is null and (b.checkpoint is not null or
       exists(select from ig_private.perspective_art_jobs j where j.run_id=b.run_id))
     or (b.ready_at is null and b.locked_until<=now() and exists(select from ig_private.perspective_art_jobs j where j.run_id=b.run_id))
     order by b.slot,b.due limit 1 for update;
   if q.run_id is not null then
     update ig_private.perspective_queue set lease=gen_random_uuid(),locked_until=now()+interval '6 minutes'
       where run_id=q.run_id returning * into q;
     update ig_private.perspective_art_jobs set lease=q.lease,steps=steps+1,expires_at=q.locked_until
       where run_id=q.run_id returning * into job;
     if job.run_id is not null then
       return jsonb_build_object('queue_version',1,'stage','art','run_id',job.run_id,'lease',job.lease,'article',job.article,'slug',q.slug,
        'plan',job.plan,'attempts',job.attempts,'steps',job.steps,'feedback',job.feedback,
        'frames',(select coalesce(jsonb_agg(jsonb_build_object('slot',f.slot,'sha',f.sha) order by f.slot),'[]'::jsonb)
          from ig_private.perspective_frames f where f.run_id=job.run_id));
     end if;
   else
     -- Start the lead 36 hours early. Replace ageing reserves before retiring
     -- them. At most three active lanes and twelve new commissions per day.
     if (select count(*) from ig_private.perspective_queue where ready_at is null)>=3 then return null;end if;
     select z.i into lane from generate_series(0,3) z(i)
     where (z.i>0 or cfg.next_at<=now()+interval '36 hours')
       and not exists(select from ig_private.perspective_queue b where b.slot=z.i and
         (b.ready_at is null or z.i=0 or b.valid_until>now()+interval '7 days'))
       and (select count(*) from ig_private.perspective_runs rr where rr.started_at>now()-interval '24 hours'
           and rr.diagnostics->>'lane'=z.i::text)<case when z.i=0 then 4 else 3 end
       and not exists(select from ig_private.perspective_runs rr where rr.status='held' and rr.finished_at>now()-interval '90 seconds'
           and rr.diagnostics->>'lane'=z.i::text)
     order by z.i limit 1;
     if lane is null or (select count(*) from ig_private.perspective_runs rr where rr.started_at>now()-interval '24 hours'
          and rr.diagnostics?'lane')>=12 then return null;end if;
     select count(*) into serial from ig_private.perspective_runs rr where rr.diagnostics->>'lane'=lane::text;
     if lane=0 and (coalesce(cfg.preferred_topic,'')<>'' or serial%4=0) then
       focus=cfg.preferred_topic;
     else
       focus=(array[
        'Hotel owners. How should a team use an opening notice to decide which guestroom equipment it can still specify?',
        'Retail and leasing. When do two shopping centre footfall figures justify different store decisions?',
        'HORECA procurement. What should a buyer reconcile between a warranty and a service commitment before signing off a supply order?',
        'Entertainment venues. Assess how an operator should test capacity and visitor flows before changing an admission window.',
        'Real estate. Which area definition should govern an occupier’s comparison of two offices?',
        'Hotel feasibility. How does the unit of observation change a group demand forecast?',
        'Transactions. How should a buyer read the difference between an executed agreement and a completed handover?',
        'Hospitality project delivery. Which commissioning records should be handed to the operator before a guestroom opens?',
        'Retail. When does reported growth in store count say little about the outcome at one location?',
        'HORECA. Decide which kitchen equipment outputs can be compared using published manufacturer performance data.',
        'Destinations. How can ticketing records distinguish a repeat visit from a new visitor?',
        'Commercial leasing. How can a tenant compare fit-out obligations across two otherwise similar offers?'
       ])[1+mod(greatest(lane-1,0)+3*serial+case when lane=0 then 1 else 0 end,12)];
     end if;
     insert into ig_private.perspective_runs(status,diagnostics) values('researching',
       jsonb_build_object('stage','research','lane',lane,'purpose',case when lane=0 then 'feature' else 'reserve' end)) returning * into r;
     insert into ig_private.perspective_queue(run_id,slot,due,focus,lease,locked_until)
       values(r.id,lane,cfg.next_at,focus,gen_random_uuid(),now()+interval '6 minutes') returning * into q;
   end if;
   return jsonb_build_object('queue_version',1,'run_id',q.run_id,'lease',q.lease,'checkpoint',q.checkpoint,'cadence_days',cfg.cadence_days,
     'purpose',case when q.slot=0 then 'feature' else 'reserve' end,'preferred_topic',q.focus,
     'recent_titles',(select coalesce(jsonb_agg(t),'[]') from (
       select title t from public.ig_public_content where kind='article'
       union select rr.title from ig_private.perspective_runs rr where rr.status in ('ready','researching') and rr.id<>q.run_id and rr.title is not null
       union select b.focus from ig_private.perspective_queue b where b.run_id<>q.run_id and b.focus<>''
     ) titles),
     'popular_practices',(select coalesce(jsonb_agg(interest),'[]') from (select practice_interest interest from ig_private.gullu_turns
       where created_at>now()-interval '30 days' group by practice_interest having count(distinct session_id)>=3 order by count(*) desc limit 4) top));
 end if;
 select * into r from ig_private.perspective_runs where id=(p->>'run_id')::uuid and status='researching' for update;
 if r.id is null then return null;end if;
 select * into q from ig_private.perspective_queue where run_id=r.id for update;
 if q.run_id is null or not cfg.enabled or q.lease is null or q.lease is distinct from (p->>'lease')::uuid or q.locked_until<=now()
 then raise exception 'Artwork lease expired';end if;
 select * into job from ig_private.perspective_art_jobs where run_id=r.id for update;
 if a='checkpoint' then
   if job.run_id is not null or q.checkpoint is not null or jsonb_typeof(p->'checkpoint') is distinct from 'object'
    then raise exception 'Unexpected research checkpoint';end if;
   update ig_private.perspective_queue set checkpoint=p->'checkpoint',lease=null,locked_until=null where run_id=r.id;
   update ig_private.perspective_runs set title=p#>>'{checkpoint,draft,title}',diagnostics=diagnostics||'{"stage":"pending independent recheck"}' where id=r.id;
   return 'true'::jsonb;
 end if;
 if a='queue_art' then
   if job.run_id is not null or coalesce(article#>>'{verification,report}','') !~ '^VERIFIED[[:space:]]'
      or (article#>>'{verification,kind}') is distinct from (case when q.slot=0 then 'feature' else 'reserve' end)
      or coalesce(jsonb_array_length(article->'sections'),0) not between 5 and 7 or
      coalesce(jsonb_array_length(article->'sources'),0)<2 or coalesce(length(article->>'title'),0) not between 5 and 90
      or coalesce(length(article->>'body'),0)<150 then raise exception 'Verified draft required';end if;
   if exists(select from public.ig_public_content where kind='article' and lower(title)=lower(article->>'title'))
    or exists(select from ig_private.perspective_art_jobs j where lower(j.article->>'title')=lower(p#>>'{article,title}') or j.article->>'body'=p#>>'{article,body}')
    then raise exception 'Duplicate Perspective';end if;
   slug_base=trim(both '-' from regexp_replace(lower(left(article->>'title',88)),'[^a-z0-9]+','-','g'));
   slug_base=coalesce(nullif(slug_base,''),'perspective')||'-'||left(r.id::text,8);
   insert into ig_private.perspective_art_jobs(run_id,article) values(r.id,article);
   update ig_private.perspective_queue set checkpoint=null,slug=slug_base,lease=null,locked_until=null where run_id=r.id;
   update ig_private.perspective_runs set title=article->>'title',diagnostics=diagnostics||'{"stage":"illustration planning"}' where id=r.id;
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
     update ig_private.perspective_queue set lease=null,locked_until=null where run_id=r.id;
     update ig_private.perspective_runs set diagnostics=diagnostics||jsonb_build_object('stage',left(p->>'stage',120),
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
     manifest_in=p->'artwork';
     if p->>'review' is distinct from 'approved' or manifest_in->>'version' is distinct from '1'
       or coalesce(jsonb_array_length(manifest_in->'frames'),0)<>4 or
        (select count(*) from ig_private.perspective_frames f where f.run_id=r.id)<>4
       then raise exception 'All four approved images are required';end if;
     for idx in 0..3 loop
       frame=manifest_in->'frames'->idx;
       if not exists(select from ig_private.perspective_frames f where f.run_id=r.id and f.slot=idx and f.sha=frame->>'sha')
         or coalesce(length(frame->>'alt'),0) not between 5 and 200
         or coalesce(length(frame->>'caption'),0) not between 5 and 240
         or (frame->>'section')::int is distinct from (array[-1,0,jsonb_array_length(article->'sections')/2,jsonb_array_length(article->'sections')-1])[idx+1]
       then raise exception 'Illustration mismatch';end if;
     end loop;
   end if;
 end if;
 if a='hold' then
   update ig_private.perspective_runs set status='held',finished_at=now(),error=left(coalesce(p->>'error','Evidence review incomplete'),400),
     diagnostics=diagnostics||case when jsonb_typeof(p->'diagnostics')='object' and octet_length((p->'diagnostics')::text)<98000 then p->'diagnostics' else '{}'::jsonb end where id=r.id;
   return null;
 end if;
 if a is distinct from 'publish' or coalesce(p#>>'{print,sha}','') !~ '^[a-f0-9]{64}$' or
    coalesce((p#>>'{print,size}')::int,0) not between 4096 and 4000000 then raise exception 'Print proof required';end if;
 update ig_private.perspective_queue set ready_at=now(),lease=null,locked_until=null,
    valid_until=now()+case when q.slot=0 then interval '48 hours' else interval '42 days' end,
    manifest=manifest_in,proof=p->'print' where run_id=r.id;
 update ig_private.perspective_runs set status='ready',finished_at=now(),
   diagnostics=diagnostics||jsonb_build_object('stage','ready','model',job.plan->>'model','attempts',job.attempts,'proof',p->'print','checked_at',now()),
   title=article->>'title',verification=article->'verification',candidates=article->'candidates',selection_reason=article->>'selectionReason' where id=r.id;
 -- Replace an ageing standby only after its successor has passed every gate.
 update ig_private.perspective_runs rr set status='held',error='Replaced by newer checked edition',finished_at=now()
   from ig_private.perspective_queue b where b.slot=q.slot and b.run_id<>r.id and b.run_id=rr.id and b.ready_at is not null;
 released=ig_private.release_perspective();
 return coalesce(released,jsonb_build_object('ready',true));
end $function$;

-- The existing two-minute worker also checks the release date. Use a local
-- clock as an independent path that requires no remote calls or API secrets.
do $scheduler$
begin
 if to_regnamespace('cron') is not null and exists(select from pg_extension where extname='pg_cron') then
  perform cron.schedule('ig-journal-release','* * * * *',
    'select ig_private.release_perspective() where exists (select from ig_private.intelligence_settings where id and enabled and next_at<=now())');
 end if;
end $scheduler$;
notify pgrst,'reload schema';
