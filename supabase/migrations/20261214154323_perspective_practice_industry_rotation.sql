-- The private queue keeps its editorial assignment across throttling, revisions
-- and artwork. Only actual public releases participate in the seven-issue count.
alter table ig_private.perspective_queue
 add column rotation_round integer,
 add column practice text,
 add column industry text;

-- Existing public issues and member-only archives are immutable. The extra
-- manufacturing issue opened this rotation. Include it even after retirement.
update ig_private.perspective_runs r set diagnostics=coalesce(r.diagnostics,'{}')||
 jsonb_build_object('rotationRound',1,'practice',c.public_data->>'sector','industry',c.public_data->>'industry')
from public.ig_public_content c where r.content_id=c.id and r.status='published'
 and c.kind='article' and c.slug='gem-invoice-treds-payroll-working-capital'
 and c.public_data->>'sector'='Debt & Special Situations' and c.public_data->>'industry'='Industrial manufacturing';

create unique index perspective_one_practice_per_round on ig_private.perspective_runs
 ((diagnostics->>'rotationRound'),(diagnostics->>'practice'))
 where status='published' and diagnostics ? 'rotationRound';
create unique index perspective_one_industry_per_round on ig_private.perspective_runs
 ((diagnostics->>'rotationRound'),(diagnostics->>'industry'))
 where status='published' and diagnostics ? 'rotationRound';

-- The next round is available for reserve preparation only. Practice identifies
-- the client decision. Industry identifies the business in the worked example.
create function ig_private.perspective_plan()
returns table(round_no integer,priority integer,practice_name text,industry_name text,brief text,completed boolean,is_current boolean)
language sql stable security invoker set search_path='' as $plan$
 with history as (
  select (diagnostics->>'rotationRound')::int n, diagnostics->>'practice' practice,
         diagnostics->>'industry' industry,finished_at,id
  from ig_private.perspective_runs where status='published' and diagnostics ? 'rotationRound'
 ), period as (select 1+count(*)::int/7 n from history),
 last_issue as (select * from history order by finished_at desc,id desc limit 1),
 roster(pos,practice,industry,focus) as (values
  (1,'Debt & Special Situations','Industrial manufacturing','Manufacturing businesses, factory liquidity, restructuring or creditor recoveries.'),
  (2,'Entertainment & Destinations','Visitor attractions','Ticketed attractions, live venues, theme parks or cultural destinations.'),
  (3,'Real Estate Listings & Advisory','Commercial property','Office buildings, business parks or commercial redevelopment.'),
  (4,'Retail & Leasing','Consumer retail','Shopping centres, store networks, retail formats or merchandise distribution.'),
  (5,'Hospitality & Project Delivery','Hotels and lodging','Hotel feasibility, operator decisions, development or opening readiness.'),
  (6,'Transaction Advisory','Transport and logistics','A diligence, valuation, sale or acquisition decision involving freight, ports, transport or logistics infrastructure.'),
  (7,'HORECA Procurement','Food service','Procurement for standalone restaurants, institutional catering or central kitchens, independent of accommodation.')
 )
 select n.i, case when l.n is not null and n.i=l.n+1 and (l.practice=s.practice or l.industry=s.industry) then 8 else s.pos end,
   s.practice,s.industry,s.focus,
   exists(select from history h where h.n=n.i and (h.practice=s.practice or h.industry=s.industry)),n.i=p.n
 from period p cross join lateral generate_series(p.n,p.n+1) n(i)
 cross join roster s left join last_issue l on true
$plan$;
revoke all on function ig_private.perspective_plan() from public,anon,authenticated;

-- Assign only an existing, checked matching practice to a reserve. Keep the
-- article, four image hashes, illustration metadata, proof and lifespan intact.
update ig_private.perspective_queue q
 set practice=p.practice_name,industry=p.industry_name,rotation_round=p.round_no
 from ig_private.perspective_art_jobs j, ig_private.perspective_plan() p
 where j.run_id=q.run_id and p.is_current and not p.completed
   and j.article->>'practice'=p.practice_name and q.ready_at is not null;
do $check$
begin
 if exists(select from ig_private.perspective_queue where practice is null)
 then raise exception 'Unmatched editorial assignment. Finish the active draft before migration.';end if;
end $check$;
alter table ig_private.perspective_queue alter column practice set not null,
 alter column industry set not null, alter column rotation_round set not null;
update ig_private.perspective_runs r set diagnostics=coalesce(diagnostics,'{}')||
 jsonb_build_object('rotationRound',q.rotation_round,'practice',q.practice,'industry',q.industry)
 from ig_private.perspective_queue q where q.run_id=r.id;


create or replace function ig_private.release_perspective() returns jsonb language plpgsql security invoker set search_path='' as $$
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
    join ig_private.perspective_plan() e on e.is_current and not e.completed
      and e.round_no=b.rotation_round and e.practice_name=b.practice and e.industry_name=b.industry
    where b.ready_at is not null and b.valid_until>now() and r.status='ready'
    order by e.priority,(b.slot=0) desc,b.valid_until,b.ready_at for update of b loop
   select * into job from ig_private.perspective_art_jobs where run_id=q.run_id;
   article=job.article;manifest=q.manifest;slug_base=q.slug;
   if article->>'practice' is distinct from q.practice
     or coalesce(article->>'industry',q.industry) is distinct from q.industry
     or coalesce(article#>>'{verification,report}','') !~ '^VERIFIED[[:space:]]'
     or coalesce(q.proof->>'sha','') !~ '^[a-f0-9]{64}$'
     or (select count(*) from ig_private.perspective_frames f where f.run_id=q.run_id and
        f.sha=manifest->'frames'->(f.slot::int)->>'sha')<>4 then
     update ig_private.perspective_runs set status='held',error='Preflight integrity expired',finished_at=now() where id=q.run_id;
     continue;
   end if;
   cycle=(date_trunc('week',now() at time zone 'Asia/Kolkata')+make_interval(days=>cfg.cadence_days,hours=>9)) at time zone 'Asia/Kolkata';
 pd=jsonb_build_object('artwork',manifest,'engine','perspectives','sector',q.practice,'industry',q.industry,'rotationRound',q.rotation_round,'sections',article->'sections','sources',article->'sources','image','/images/journal/'||slug_base||'/0-'||(manifest#>>'{frames,0,sha}')||'.jpg');
 insert into public.ig_content(kind,slug,title,summary,body,seo_title,seo_description,public_data,status,published_version)
 values('article',slug_base,article->>'title',article->>'summary',article->>'body',left(article->>'title',90),left(article->>'summary',200),pd,'published',1) returning * into item;
 insert into public.ig_content_revisions(content_id,version,snapshot) values(item.id,item.version,to_jsonb(item));
 insert into public.ig_public_content(id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version)
 values(item.id,item.kind,item.slug,item.title,item.summary,item.body,item.seo_title,item.seo_description,item.public_data,item.version);
   update ig_private.perspective_runs set status='published',finished_at=now(),
     diagnostics=diagnostics||jsonb_build_object('stage','published','practice',q.practice,'industry',q.industry,'rotationRound',q.rotation_round,'scheduled',cfg.next_at,'released_from_reserve',q.slot<>0),
     content_id=item.id where id=q.run_id;
   update ig_private.intelligence_settings set attempts=0,next_at=cycle where id;
   insert into public.ig_audit(action,entity_id,detail) values('perspectives.auto_published',item.id::text,
     jsonb_build_object('run_id',q.run_id,'due',cfg.next_at,'reserve',q.slot<>0));
   -- Retire only the backup for the published practice or the late lead.
   -- A skipped practice remains first in line. No other assignment advances.
   update ig_private.perspective_runs r set status='held',finished_at=now(),error='Release completed or assignment already covered'
     from ig_private.perspective_queue b where r.id=b.run_id and (b.slot=0 or
       (b.rotation_round=q.rotation_round and (b.practice=q.practice or b.industry=q.industry)));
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
 q ig_private.perspective_queue; released jsonb; lane int; target record; focus text;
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
   if exists(select from ig_private.perspective_queue where ready_at is null and retry_after>now()) then return null;end if;
   -- A dead worker cannot strand other subjects or affect the release clock.
   update ig_private.perspective_runs rr set status='held',error='Preparation lease expired',finished_at=now()
     where rr.status='researching' and rr.started_at<now()-interval '7 minutes'
     and not exists(select from ig_private.perspective_queue b where b.run_id=rr.id);
   update ig_private.perspective_runs rr set status='held',error='Preparation attempt expired',finished_at=now()
    from ig_private.perspective_queue b left join ig_private.perspective_art_jobs j on b.run_id=j.run_id
    where rr.id=b.run_id and rr.status='researching' and coalesce(b.locked_until,'-infinity')<=now()
     and (j.steps>=10 or (j.run_id is null and b.lease is not null) or rr.started_at<now()-interval '3 hours');
   select b.* into q from ig_private.perspective_queue b
     where b.ready_at is null and b.lease is null and (b.checkpoint is not null or b.throttles>0 or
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
     -- The first outstanding assignment is the lead. Keep an independent
     -- evergreen backup for it, plus the next two distinct practice/industry pairs.
     -- An expiring item may be replaced by a new story in its own slot.
     select e.* into target from ig_private.perspective_plan() e
      where not e.completed and (lane>0 or e.is_current) and
       (lane=0 or not exists(select from ig_private.perspective_queue x
         where x.slot>0 and x.slot<>lane and (x.practice=e.practice_name or x.industry=e.industry_name)))
      order by e.round_no,e.priority limit 1;
     if target.practice_name is null then return null;end if;
     focus=case when lane=0 then coalesce(cfg.preferred_topic,'') else '' end;
     insert into ig_private.perspective_runs(status,diagnostics) values('researching',
       jsonb_build_object('stage','research','lane',lane,'purpose',case when lane=0 then 'feature' else 'reserve' end,
         'rotationRound',target.round_no,'practice',target.practice_name,'industry',target.industry_name)) returning * into r;
     insert into ig_private.perspective_queue(run_id,slot,due,focus,lease,locked_until,rotation_round,practice,industry)
       values(r.id,lane,cfg.next_at,focus,gen_random_uuid(),now()+interval '6 minutes',target.round_no,
          target.practice_name,target.industry_name) returning * into q;
   end if;
   return jsonb_build_object('queue_version',1,'run_id',q.run_id,'lease',q.lease,'checkpoint',q.checkpoint,'cadence_days',cfg.cadence_days,
     'purpose',case when q.slot=0 then 'feature' else 'reserve' end,'preferred_topic',q.focus,
     'assignment',(select jsonb_build_object('round',e.round_no,'practice',e.practice_name,'industry',e.industry_name,'brief',e.brief)
       from ig_private.perspective_plan() e where e.round_no=q.rotation_round and e.practice_name=q.practice
         and e.industry_name=q.industry and not e.completed),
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
 if a='backoff' then
   if q.throttles>=5 then
     update ig_private.perspective_runs set status='held',finished_at=now(),error='Provider limit persisted after five delays'
       where id=r.id;
     return 'true'::jsonb;
   end if;
   -- Only restore calls explicitly declined before an image was produced.
   if job.run_id is not null then
     for idx in 0..3 loop
       if coalesce(p->'declined','[]'::jsonb) @> jsonb_build_array(idx)
         and not exists(select from ig_private.perspective_frames f where f.run_id=r.id and f.slot=idx)
         and job.attempts[idx+1]>0 then
         update ig_private.perspective_art_jobs set attempts[idx+1]=attempts[idx+1]-1 where run_id=r.id;
       end if;
     end loop;
     update ig_private.perspective_art_jobs set lease=null,expires_at=null,steps=greatest(0,steps-1) where run_id=r.id;
   end if;
   update ig_private.perspective_queue set lease=null,locked_until=null,throttles=throttles+1,
     retry_after=now()+make_interval(secs=>greatest(120*(1<<q.throttles),
         case when p->>'reason'='quota' then 1800 else 0 end,least(3600,(p->>'seconds')::int)))
     where run_id=r.id returning * into q;
   update ig_private.perspective_runs set diagnostics=diagnostics||jsonb_build_object(
     'stage',case when p->>'reason'='quota' then 'Waiting for API quota' else 'Waiting for API rate limit' end,
     'retry_after',q.retry_after,'delays',q.throttles) where id=r.id;
   return 'true'::jsonb;
 end if;
 if a='checkpoint' then
   if job.run_id is not null or q.checkpoint is not null or jsonb_typeof(p->'checkpoint') is distinct from 'object'
    then raise exception 'Unexpected research checkpoint';end if;
   update ig_private.perspective_queue set checkpoint=p->'checkpoint',lease=null,locked_until=null where run_id=r.id;
   update ig_private.perspective_runs set title=p#>>'{checkpoint,draft,title}',diagnostics=diagnostics||'{"stage":"pending independent recheck"}' where id=r.id;
   return 'true'::jsonb;
 end if;
 if a='queue_art' then
   if article->>'practice' is distinct from q.practice or article->>'industry' is distinct from q.industry
      or article#>>'{verification,industry}' is distinct from q.industry
      or not exists(select from ig_private.perspective_plan() e where not e.completed and
        e.round_no=q.rotation_round and e.practice_name=q.practice and e.industry_name=q.industry)
     then raise exception 'Edition outside assigned practice or industry';end if;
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
   update ig_private.perspective_queue set checkpoint=null,slug=slug_base,throttles=0,retry_after=null,lease=null,locked_until=null where run_id=r.id;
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
   'rotation',(select jsonb_agg(jsonb_build_object('round',e.round_no,'practice',e.practice_name,
       'industry',e.industry_name,'published',e.completed) order by e.priority)
       from ig_private.perspective_plan() e where e.is_current),
   'items',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'lane',b.slot,'practice',b.practice,'industry',b.industry,'round',b.rotation_round,'title',r.title,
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

notify pgrst,'reload schema';
