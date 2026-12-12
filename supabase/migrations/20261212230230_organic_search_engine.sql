-- Per-URL Web search windows. No search terms, personal identifiers or URL parameters.
-- A page row is a complete 28-day sample, never a daily increment.
create table ig_private.organic_settings (
  singleton boolean primary key default true check(singleton),
  installed_at timestamptz not null default now(),
  enabled boolean not null default false, last_run timestamptz, changed_at timestamptz, changed_by uuid
);
insert into ig_private.organic_settings(singleton) values(true);
create table ig_private.organic_windows (
  path text not null, through_day date not null, clicks int not null, impressions int not null,
  position numeric not null, imported_at timestamptz not null default now(),
  primary key (path, through_day),
  check (impressions between 1 and 1000000000 and clicks between 0 and impressions and position between 1 and 10000)
);
create index organic_window_end on ig_private.organic_windows(through_day);
create table ig_private.organic_tests (
  id uuid primary key default gen_random_uuid(), path text not null, revision timestamptz not null,
  original_title text not null, original_description text, title text not null, description text not null,
  started_at timestamptz not null default now(), baseline_day date not null, review_day date not null,
  before_clicks int not null, before_impressions int not null, before_position numeric not null,
  result_day date, after_clicks int, after_impressions int, after_position numeric,
  status text not null default 'testing' check(status in ('testing','kept','restored','inconclusive','superseded','stopped','expired')),
  closed_at timestamptz, stopped_by uuid,
  unique(path, revision)
);
create unique index organic_one_active on ig_private.organic_tests(path) where status in ('testing','kept');
alter table ig_private.organic_settings enable row level security;
alter table ig_private.organic_windows enable row level security;
alter table ig_private.organic_tests enable row level security;
revoke all on ig_private.organic_settings,ig_private.organic_windows,ig_private.organic_tests from public,anon,authenticated;

-- Only public snapshots with an unchanged publication date qualify. Never read
-- draft revisions, restricted documents, deal terms or user-entered keywords.
create view ig_private.organic_targets with (security_invoker=true) as
with candidates as (
  select c.*,
    (case c.kind when 'article' then '/insights/' when 'opportunity' then '/opportunities/'
      when 'retail_space' then '/retail-leasing/spaces/' end)||c.slug as path,
    c.public_data->>'city' as city,
    coalesce(c.public_data->>'reference','') ~* 'portfolio reference' as portfolio,
    case
      when c.kind='retail_space' and c.slug='unitech-cyber-park-tower-b-office-801-sector-39-gurugram-retail-space-leasing-mandate-e99704fa'
        and c.published_at='2026-11-18 14:24:52.275985+00' and c.title='Unitech Cyber Park Office, Gurugram'
        and c.summary like '%4,361 sq ft%Tower B%Sector 39%70 workstations%' then 'unitech'
      when c.kind='opportunity' and c.slug='prism-tower-gurgaon' and c.title='Prism Tower'
        and c.published_at='2026-11-13 18:34:15.351344+00' and c.public_data->>'reference'='Portfolio reference'
        and c.public_data->>'city'='Gurugram' then 'prism'
      when c.kind='article' and c.slug='hospitality-project-brief'
        and c.published_at='2026-11-12 22:21:46.984987+00' and c.title='A hospitality project starts with a better brief.'
        then 'brief'
    end as edition
  from public.ig_public_content c
  where c.kind in ('article','opportunity','retail_space') and c.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and length(c.slug)<=150 and c.published_at <= now()
    and coalesce(c.public_data->>'confidential','false')='false'
    and coalesce(c.public_data->>'listing_archived','false')='false'
    and coalesce(c.public_data->>'listing_status','available')='available'
    and coalesce(c.public_data->>'listing_status_label','')=''
    and coalesce(c.public_data->>'availability','') in ('','Available','To confirm')
    and (c.kind<>'retail_space' or not exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(c.public_data->'units')='array'
        then c.public_data->'units' else '[]'::jsonb end) u
      where coalesce(u->>'status','') not in ('Available','To confirm')))
), suggestions as (
  select path, published_at as revision, coalesce(nullif(seo_title,''),title) as original_title,
    coalesce(nullif(seo_description,''),summary) as original_description,
    case edition
      when 'unitech' then 'Unitech Cyber Park, Sector 39, Gurugram | Fitted Office'
      when 'prism' then 'Prism Tower, Gurugram'
      when 'brief' then 'How to Write a Hotel Project Brief | Design & Budget'
      else case
        when kind in ('retail_space','opportunity') and city ~ '^[A-Za-z .-]{2,40}$'
          and strpos(lower(title),lower(city))=0 then title||', '||city
        when kind='article' and length(public_data->>'sector') between 3 and 32
          and strpos(lower(title),lower(public_data->>'sector'))=0
          then rtrim(title,'.')||' | '||(public_data->>'sector')
      end
    end as test_title,
    case edition
      when 'unitech' then 'Explore a fitted 4,361 sq ft office in Tower B, Unitech Cyber Park, Sector 39, Gurugram. See the 70 workstations and confirm the area basis and availability.'
      when 'prism' then 'Prism Tower in Gurugram combines commercial and hospitality uses. View this portfolio reference and discuss similar properties with India Gully.'
      when 'brief' then 'Plan a hotel project brief around your guests, room needs, kitchens and service routes. See how to align the design, operating needs and budget.'
      else coalesce(nullif(seo_description,''),summary)
    end as test_description
  from candidates
  where edition is not null or (not portfolio and coalesce(nullif(seo_title,''),title)=title and
    (kind='article' or public_data->>'confidential'='false'))
)
select * from suggestions where length(test_title) between 12 and 64 and test_title<>original_title
  and length(test_description) between 40 and 165 and test_description ~ '[.?!]$'
  and (test_title||test_description) !~ '[<>[:cntrl:]]'
union all
-- Reviewed section alternatives are tied to their original wording. Start
-- collecting their windows now and allow a new baseline to develop.
select x.path,s.installed_at,x.original_title,x.original_description,x.title,x.description
  from ig_private.organic_settings s cross join (values
    ('/opportunities','Real Estate Listings | Commercial & Hospitality','Browse India Gully’s real estate listings. Explore real estate and hospitality listings by location and asset type, view property briefs and discuss your requirements.','Commercial Properties & Hotels in India','Explore commercial property and hotel listings across India. Compare locations and asset types, read property briefs and discuss your requirements.'),
    ('/projects','Hospitality Design Coordination & PMC','Connect hospitality feasibility, design coordination, project management, procurement and opening readiness with India Gully.','Hotel Project Management & Design Coordination in India','Plan a hotel opening or refurbishment with India Gully. Explore feasibility, design coordination, project management, procurement and handover.'),
    ('/horeca','HORECA Procurement & Project Supplies','Source hotel, restaurant and café equipment, tableware, linen, housekeeping and operating supplies through India Gully’s procurement team.','Hotel & Restaurant Supplies in India | HORECA Procurement','Browse hotel and restaurant equipment, tableware, linen and housekeeping supplies. Compare specifications and request a project quotation.'),
    ('/valuation','Free Property & Hotel Valuation Tools','Explore property income capitalisation, discounted cash flow and hotel enterprise value using transparent, editable assumptions.','Property & Hotel Valuation Calculators','Compare property income, cash flow and hotel valuation scenarios with editable assumptions. Review the calculations and discuss your project.'),
    ('/practices','Our Advisory Practices','Explore India Gully’s practices in real estate, transaction advisory, debt, hospitality, retail leasing and entertainment destinations.','Real Estate, Hospitality & Transaction Advisory in India','Find advisory services for real estate transactions, debt, hospitality projects, leasing and entertainment destinations across India.'),
    ('/insights','Real Estate & Hospitality Perspectives','Practical perspectives on transaction readiness, hospitality project delivery and HORECA procurement from India Gully.','Real Estate & Hotel Project Insights in India','Read India Gully’s analysis of property transactions, hotel design, project delivery and procurement decisions for owners and operators.'),
    ('/retail-leasing','Retail leasing mandates','Explore promoter spaces, unit availability and published brand expansion requirements.','Retail & Office Leasing in India | Spaces and Requirements','Explore retail and office spaces, review published brand requirements, and discuss site selection or a leasing mandate with India Gully.')
  ) x(path,original_title,original_description,title,description) where s.singleton;
revoke all on ig_private.organic_targets from public,anon,authenticated;

-- Restricted to the importer. Validate the source and window against daily
-- totals already received. Omitted URLs are unknown, never treated as zero.
create function ig_private.import_organic_pages(property text, first_day date, last_day date, pages jsonb)
returns int language plpgsql security invoker set search_path='' as $$
declare n int;
begin
  if property is distinct from 'https://indiagully.com/' or first_day is null or last_day is null
    or last_day-first_day<>27 or last_day>=(now() at time zone 'America/Los_Angeles')::date
    or (select count(*) from ig_private.search_daily where day between first_day and last_day)<>28
    or jsonb_typeof(pages) is distinct from 'array' or jsonb_array_length(pages) not between 1 and 1000
  then raise exception 'Expected a complete 28-day Web export for the verified URL prefix'; end if;
  insert into ig_private.organic_windows as w(path,through_day,clicks,impressions,position)
    select t.path,last_day,p.clicks,p.impressions,p.position
    from jsonb_to_recordset(pages) as p(path text,clicks int,impressions int,position numeric)
    join ig_private.organic_targets t on t.path=p.path
    on conflict (path,through_day) do update set clicks=excluded.clicks, impressions=excluded.impressions,
      position=excluded.position,imported_at=now();
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function ig_private.import_organic_pages(text,date,date,jsonb) from public,anon,authenticated;

-- Conservative selection rule, not a causal claim. Compare disjoint 28-day
-- windows, requiring more clicks, stronger CTR, and no material position loss.
create function ig_private.organic_decision(bc int,bi int,bp numeric,ac int,ai int,ap numeric)
returns text language sql immutable strict security invoker set search_path='' as $$
  with rates as (
    select bc::numeric/bi as b, ac::numeric/ai as a, (bc+ac)::numeric/(bi+ai) as pooled
  )
  select case
    when ai<80 or ai<bi*0.5 then 'inconclusive'
    when ac>=bc+3 and ap<=bp+2 and a>b*1.2
      and a-b>1.96*sqrt(pooled*(1-pooled)*(1.0/bi+1.0/ai)) then 'kept'
    when ac<bc or a<b or ap>bp+2 then 'restored'
    else 'inconclusive' end from rates
$$;
revoke all on function ig_private.organic_decision(int,int,numeric,int,int,numeric) from public,anon,authenticated;

create function ig_private.run_organic_search() returns int
language plpgsql security invoker set search_path='' as $$
declare today date := (now() at time zone 'America/Los_Angeles')::date;
  active boolean; slots int; n int:=0;
begin
  select enabled into active from ig_private.organic_settings where singleton for update;
  update ig_private.organic_settings set last_run=now() where singleton;
  delete from ig_private.organic_windows where through_day<today-180;
  if active is not true then return 0; end if;
  update ig_private.organic_tests e set status='superseded',closed_at=now()
    where status in ('testing','kept') and not exists (select from ig_private.organic_targets t
      where (t.path,t.revision,t.test_title,t.test_description)=(e.path,e.revision,e.title,e.description));
  -- Start counting after seven full days for discovery. Allow a missing
  -- report to recover for up to ten days, then return to the CMS metadata.
  with reports as (
    select e.id, w.* from ig_private.organic_tests e
    cross join lateral (select * from ig_private.organic_windows w where w.path=e.path
      and w.through_day between e.review_day and e.review_day+7 and w.through_day>=today-4
      and w.through_day<today order by w.through_day limit 1) w
    where e.status='testing' and today<=e.review_day+10
  )
  update ig_private.organic_tests e set status=case when r.clicks::bigint*least(28,e.baseline_day-(e.revision at time zone 'America/Los_Angeles')::date)<=e.before_clicks::bigint*28 and r.clicks>e.before_clicks then 'inconclusive' else ig_private.organic_decision(
    e.before_clicks,e.before_impressions,e.before_position,r.clicks,r.impressions,r.position) end,
    closed_at=now(), result_day=r.through_day,after_clicks=r.clicks,after_impressions=r.impressions,after_position=r.position
    from reports r where r.id=e.id;
  update ig_private.organic_tests set status='expired',closed_at=now()
    where status='testing' and today>review_day+10;
  select greatest(0,3-count(*)) into slots from ig_private.organic_tests where status='testing';
  if slots>0 then
    insert into ig_private.organic_tests(path,revision,original_title,original_description,title,description,
      baseline_day,review_day,before_clicks,before_impressions,before_position)
      select t.path,t.revision,t.original_title,t.original_description,t.test_title,t.test_description,
        w.through_day,today+35,w.clicks,w.impressions,w.position
      from ig_private.organic_targets t join ig_private.organic_windows w on w.path=t.path
      where w.through_day=(select max(day) from ig_private.search_daily)
        and w.through_day between today-4 and today-1
        and (t.revision at time zone 'America/Los_Angeles')::date<=w.through_day-21
        and w.impressions>=80 and w.position between 4 and 20 and w.clicks*100.0/w.impressions<2
        and not exists (select from ig_private.organic_tests e where e.path=t.path and e.revision=t.revision)
      order by (w.impressions*0.02-w.clicks) desc,t.path limit slots
      on conflict do nothing;
    get diagnostics n=row_count;
  end if;
  return n;
end $$;
revoke all on function ig_private.run_organic_search() from public,anon,authenticated;

-- The public projection contains only display text that can appear on a
-- currently published page. The original CMS record is never updated.
create function ig_private.organic_copy() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('path',e.path,'revision',e.revision,
    'title',e.title,'description',e.description,'sourceTitle',e.original_title,'sourceDescription',e.original_description)), '[]'::jsonb)
  from ig_private.organic_tests e join ig_private.organic_targets t on t.path=e.path and t.revision=e.revision
    and e.title=t.test_title and e.description=t.test_description
  where (select enabled from ig_private.organic_settings where singleton)
    and (e.status='kept' or (e.status='testing' and (now() at time zone 'America/Los_Angeles')::date<=e.review_day+10))
$$;
create function public.ig_organic_copy() returns jsonb language sql stable security invoker set search_path=''
as $$select ig_private.organic_copy()$$;
revoke all on function ig_private.organic_copy(),public.ig_organic_copy() from public,anon,authenticated;
grant execute on function ig_private.organic_copy(),public.ig_organic_copy() to anon,authenticated;

create function ig_private.organic_report() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.ig_require_staff_workspace();
  return (select jsonb_build_object('enabled',s.enabled,'last_run',s.last_run,
    'can_manage',ig_private.allowed('settings.manage'),
    'through_day',(select max(through_day) from ig_private.organic_windows),
    'tests',(select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at desc,t.before_impressions desc),'[]')
      from (select e.path,e.id,e.title,e.description,e.original_title,e.original_description,
        e.status,e.started_at,e.revision,e.baseline_day,e.review_day,e.before_clicks,e.before_impressions,e.before_position,
        e.result_day,e.after_clicks,e.after_impressions,e.after_position,
        exists(select from ig_private.organic_targets g where g.path=e.path and g.revision=e.revision) as current_revision,
        (select max(through_day) from ig_private.organic_windows w where w.path=e.path) as last_sample,
        a.entries,a.contacts
        from ig_private.organic_tests e left join lateral (
          select coalesce(sum(visits),0) as entries,coalesce(sum(contacts),0) as contacts
          from ig_private.traffic_daily d where d.page=e.path and d.channel='Organic search'
            and d.day>(e.started_at at time zone 'Asia/Kolkata')::date
            and d.day< (coalesce(e.closed_at,now()) at time zone 'Asia/Kolkata')::date
        ) a on true order by e.status='testing' desc,e.started_at desc limit 40) t))
    from ig_private.organic_settings s where singleton);
end $$;
create function public.ig_organic_report() returns jsonb language sql stable security invoker set search_path=''
as $$select ig_private.organic_report()$$;
revoke all on function ig_private.organic_report(),public.ig_organic_report() from public,anon,authenticated;
grant execute on function ig_private.organic_report(),public.ig_organic_report() to authenticated;

create function ig_private.organic_control(operation text, test_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.ig_require_staff_workspace();
  if auth.uid() is null or ig_private.allowed('settings.manage') is not true then
    raise exception 'Settings access required' using errcode='42501'; end if;
  perform 1 from ig_private.organic_settings where singleton for update;
  if operation in ('pause','resume') and test_id is null then
    update ig_private.organic_settings set enabled=(operation='resume'),changed_at=now(),changed_by=auth.uid()
      where singleton;
    if operation='pause' then
      update ig_private.organic_tests set status='stopped',closed_at=now(),stopped_by=auth.uid() where status='testing';
    end if;
  elsif operation='stop' and test_id is not null then
    update ig_private.organic_tests set status='stopped',closed_at=now(),stopped_by=auth.uid()
      where id=test_id and status in ('testing','kept');
    if not found then raise exception 'Test has already ended'; end if;
  else raise exception 'Unknown action'; end if;
end $$;
create function public.ig_organic_control(operation text, test_id uuid default null) returns void
language sql security invoker set search_path='' as $$select ig_private.organic_control(operation,test_id)$$;
revoke all on function ig_private.organic_control(text,uuid),public.ig_organic_control(text,uuid) from public,anon,authenticated;
grant execute on function ig_private.organic_control(text,uuid),public.ig_organic_control(text,uuid) to authenticated;
select cron.schedule('ig-organic-search','45 4 * * *', $job$select ig_private.run_organic_search()$job$);

create or replace function ig_private.traffic_record(secret text,p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare k text:=p->>'rate_key'; dest text:=p->>'page'; src text:=p->>'channel'; action text:=p->>'event'; attempts integer;
begin
  if secret is null or length(secret)<40 or not exists(select 1 from ig_private.ingest_config where id and secret_hash=encode(extensions.digest(secret,'sha256'),'hex')) then
    raise exception 'Reporting unavailable' using errcode='42501';
  end if;
  if k is null or k !~ '^[0-9a-f]{64}$' or dest is null or length(dest)>220 or src is null or src not in ('Organic search','Paid search','Paid social','Email','Social','Referral','Direct / unknown')
    or action is null or action not in ('view','contact','whatsapp','phone','email') or jsonb_typeof(p->'entry') is distinct from 'boolean' then raise exception 'Invalid traffic event'; end if;
  if dest ~ '^/insights/[a-z0-9]+(-[a-z0-9]+)*$' then
    if not exists(select 1 from public.ig_public_content where kind='article' and slug=split_part(dest,'/',3)) then dest:='/insights'; end if;
  elsif dest ~ '^/(opportunities|retail-leasing/spaces)/[a-z0-9]+(-[a-z0-9]+)*$' then
    -- Keep per-page counters only on eligible public tests. All other
    -- listing visits continue to roll up to the previous section bucket.
    if not exists (select from ig_private.organic_tests e join ig_private.organic_targets t
      on e.path=t.path and e.revision=t.revision where e.path=dest and e.status in ('testing','kept')
        and (select enabled from ig_private.organic_settings where singleton))
    then dest:='/'||split_part(dest,'/',2); end if;
  elsif dest not in ('/','/about','/careers','/contact','/get-app','/gullu','/horeca','/insights','/leadership','/nda','/opportunities','/our-work','/practices','/projects','/residences','/retail-leasing','/search','/valuation') then raise exception 'Invalid public page'; end if;
  insert into ig_private.rate_limits(key,window_start,count) values('traffic:'||k,now(),1)
    on conflict(key) do update set window_start=case when rate_limits.window_start<now()-interval '1 minute' then now() else rate_limits.window_start end,
      count=case when rate_limits.window_start<now()-interval '1 minute' then 1 else rate_limits.count+1 end returning count into attempts;
  if attempts>100 then return; end if;
  insert into ig_private.traffic_daily as t(day,page,channel,views,visits,contacts)
    values((now() at time zone 'Asia/Kolkata')::date,dest,src,(action='view')::int,(action='view' and (p->>'entry')::boolean)::int,(action<>'view')::int)
    on conflict(day,page,channel) do update set views=t.views+excluded.views,visits=t.visits+excluded.visits,contacts=t.contacts+excluded.contacts;
end $$;
