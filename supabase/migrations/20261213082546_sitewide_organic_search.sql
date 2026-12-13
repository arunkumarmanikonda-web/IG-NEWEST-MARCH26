-- A path is enrolled by publication, never by the presence of a Google row.
-- Keep the original revision-bound editorial alternatives and their install date.
alter view ig_private.organic_targets rename to organic_presets;
create view ig_private.organic_inventory with (security_invoker=true) as
with routes(kind,prefix) as (values
  ('product','/horeca/products/'),('article','/insights/'),('opportunity','/opportunities/'),
  ('retail_space','/retail-leasing/spaces/'),('retail_requirement','/retail-leasing/requirements/'),
  ('practice','/practices/'),('person','/leadership/'),('project','/our-work/'),
  ('page','/published/page/'),('faq','/published/faq/')
), records as (
  select r.prefix||c.slug path, c.kind,c.slug,c.published_at revision,c.title,
    coalesce(nullif(btrim(c.seo_title),''),c.title) original_title,
    btrim(coalesce(nullif(c.seo_description,''),c.summary,'')) original_description,
    c.public_data->>'city' city,c.public_data->>'sector' sector,
    nullif(btrim(c.public_data->>'brand'),'') brand,c.public_data->>'sku' sku,
    case
      when coalesce(c.public_data->>'listing_archived','false')<>'false'
        or coalesce(c.public_data->>'listing_status','available')<>'available'
        or coalesce(c.public_data->>'listing_status_label','')<>''
        or coalesce(c.public_data->>'availability','') not in ('','Available','To confirm','Current status and room inventory to be confirmed')
        or (c.kind='retail_space' and c.public_data ? 'units' and
          (jsonb_typeof(c.public_data->'units')<>'array' or exists (
            select from jsonb_array_elements(case when jsonb_typeof(c.public_data->'units')='array'
              then c.public_data->'units' else '[]'::jsonb end) u
              where coalesce(u->>'status','') not in ('Available','To confirm'))))
        then 'Status protected'
      when coalesce(c.public_data->>'confidential','false')<>'false' then 'Public teaser only'
      when c.public_data->>'reference' ~* 'portfolio reference' then 'Portfolio reference'
    end as protection
  from public.ig_public_content c join routes r on r.kind=c.kind
  where c.published_at<=now() and c.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and (c.kind<>'page' or (c.slug not like 'website-editor-%'
      and c.slug not in ('company-story','company-mission','company-vision')))
), extra(path,original_title,original_description,test_title) as (values
    ('/get-app','Get the India Gully app','Download India Gully for Android, iPhone and iPad. Explore properties, chat with Gullu and sign in to your project data rooms.','India Gully App for Android, iPhone & iPad'),
    ('/leadership','Our Leadership','Meet Arun Manikonda, Pavan Manikonda and Amit Jhingan. Explore the experience behind India Gully’s advisory, real estate and hospitality practices.','Real Estate & Hospitality Advisory Leadership'),
    ('/our-work','Selected Work & Experience','Selected India Gully engagements in transaction advisory, retail leasing, hospitality PMC and HORECA procurement.','Real Estate & Hospitality Projects in India'),
    ('/nda','Confidentiality & NDA Process','Understand India Gully’s confidential opportunity process, registered access, NDA acceptance and controlled information disclosure.',null),
    ('/','India Gully | Property. Advisory. Transactions.','India Gully connects real estate, transaction advisory, debt and special situations, hospitality projects and HORECA procurement in India.','India Gully | Real Estate & Hospitality Advisory in India'),
    ('/about','About India Gully','Meet India Gully, an Indian advisory and delivery practice connecting real estate, transactions, capital, hospitality and procurement.','About Our Real Estate & Hospitality Advisory Team'),
    ('/contact','Contact India Gully','Discuss your asset, transaction, hotel project or procurement brief. Contact hello@indiagully.com or +91 89889 88988.','Contact Our Property & Hospitality Advisers'),
    ('/privacy','Privacy Notice','Read how India Gully handles website enquiries, valuation inputs and technical information.',null),
    ('/data-usage','Data Usage Policy','Understand account data, policy acceptance and optional communication preferences at India Gully.',null),
    ('/terms','Terms of Use','Read the terms for using the India Gully website, public portfolio information and indicative valuation tools.',null),
    ('/practices/real-estate','Real Estate Listings & Advisory','Discover and bring to market commercial properties, hospitality assets, land and development opportunities. Our real estate listings connect buyers, investors, owners and occupiers with public property briefs, supported by transaction, leasing and development advice.','Real Estate Advisory & Property Listings in India'),
    ('/practices/transaction-advisory','Transaction Advisory','Feasibility studies, valuations and focused audits support sound commercial decisions. We combine this analytical work with transaction preparation, due diligence and execution support for acquisitions, divestments and strategic partnerships.','Real Estate Transaction Advisory in India'),
    ('/practices/debt-special-situations','Debt & Special Situations','Capital requirements, operating stress and transaction complexity need a structured response. We help promoters and investors assess options, prepare the commercial case and engage with relevant counterparties.','Property Debt & Special Situations Advisory'),
    ('/practices/hospitality','Hospitality & Project Delivery','Hospitality works when the concept, operating model and delivery plan work together. We connect feasibility and operator strategy with design coordination, project management and opening readiness.','Hotel Feasibility & Hospitality Project Delivery'),
    ('/practices/retail-leasing','Retail & Leasing','A successful retail destination needs more than occupied space. We connect catchment understanding, brand mix and commercial terms with the operating experience of the property.','Retail Leasing & Site Selection in India'),
    ('/practices/entertainment','Entertainment & Destinations','Entertainment is both a guest experience and an operating business. We help shape destinations around the audience, commercial model and practical requirements of delivery.','Entertainment & Destination Advisory in India'),
    ('/careers','Careers','Explore current opportunities to work with India Gully across our advisory, transactions and delivery practices.','Careers in Property & Hospitality Advisory'),
    ('/commerce-terms','Procurement terms','Review the terms that apply to procurement through India Gully.',null),
    ('/cookies','Cookie notice','Read how India Gully uses cookies and manage your website measurement preference.',null),
    ('/grievances','Grievances and privacy requests','Find out how to raise a grievance or make a privacy request with India Gully.',null),
    ('/refunds','Cancellation and refunds','Read the cancellation and refund policy for India Gully orders.',null),
    ('/shipping','Delivery and fulfilment','Review how India Gully handles order delivery and fulfilment.',null)
), choices as (
  select c.path,c.revision,c.kind,c.original_title,c.original_description,
    case when c.protection is null or (c.protection='Portfolio reference' and p.test_description ilike '%portfolio reference%')
      then coalesce(p.test_title,
        case when c.kind='product' then
          case when length(c.brand) between 2 and 32 and strpos(lower(c.title),lower(c.brand))=0
            and length(c.brand||' | '||c.title)<=64 then c.brand||' | '||c.title
            when length(c.title)<=44 then c.title||' | Hotel Supplies'
            when length(c.sku) between 2 and 32 then c.sku||' | HORECA Supplies' end
          when c.kind='article' then
            case when length(c.title)<=49 then rtrim(c.title,'.')||' | Perspective'
              when length(c.title)<=64 then rtrim(c.title,'.') end
          when c.kind in ('retail_space','opportunity','retail_requirement') then
            case when c.city ~ '^[A-Za-z .-]{2,40}$' and strpos(lower(c.title),lower(c.city))=0
              and length(c.title||', '||c.city)<=64 then c.title||', '||c.city
              when c.kind='retail_requirement' then c.title||' | Site Requirement'
              when c.kind='retail_space' then c.title||' | Leasing'
              else c.title||' | Property Brief' end
          when c.kind='project' then c.title||' | Project Profile'
          when c.kind='person' then c.title||' | Leadership'
          when c.kind='practice' then c.title||' | Advisory in India'
        end) end as proposed,
    coalesce(p.test_description,
      case when c.kind='article' and length(c.title)>49 then
          case when c.slug='transaction-ready' and c.title='What makes an asset ready for a serious conversation?'
            then 'Prepare a property for a transaction. Learn how a clear brief and a consistent fact base help investors assess an asset.'
            else 'Read India Gully’s perspective on “'||rtrim(c.title,'.')||'”.' end
        when c.kind='person' and length(c.original_description)>165 then
          'Meet '||c.title||' and explore their experience and areas of expertise at India Gully.'
        when length(c.original_description) between 40 and 165 and c.original_description ~ '[.?!]$'
        then c.original_description
        when c.kind='product' then 'Review '||c.title||' specifications and request a quotation from India Gully for your project.'
        when c.kind='article' then 'Read India Gully’s perspective on “'||rtrim(c.title,'.')||'”.'
        when c.kind in ('retail_space','opportunity','retail_requirement')
          then 'Review the public brief for '||c.title||' and confirm the latest details with India Gully.'
        else c.original_description end) as wording,
    c.protection
  from records c left join ig_private.organic_presets p on p.path=c.path and p.revision=c.revision
  union all
  select p.path,p.revision,'section',p.original_title,p.original_description,p.test_title,p.test_description,null
    from ig_private.organic_presets p where p.path ~ '^/[^/]+$'
  union all
  select x.path,s.installed_at,case when x.test_title is null then 'policy'
    when x.path like '/practices/%' then 'practice' else 'section' end,
    x.original_title,x.original_description,x.test_title,case x.path
      when '/practices/real-estate' then 'Explore property listings and discuss site evaluation, transaction preparation and real estate advisory with India Gully.'
      when '/practices/transaction-advisory' then 'See how India Gully helps owners prepare an asset for a transaction, organise information and evaluate proposals.'
      when '/practices/entertainment' then 'Explore India Gully’s advisory work on visitor attractions, entertainment projects and destination planning.'
      when '/practices/retail-leasing' then 'Explore retail locations, leasing mandates and expansion requirements for brands and property owners in India.'
      when '/practices/hospitality' then 'Plan a hotel project from feasibility and design coordination through procurement, project management and opening.'
      when '/practices/debt-special-situations' then 'Explore India Gully’s debt and special situations advisory for property and hospitality projects in India.'
      else x.original_description end,
    case when x.test_title is null then 'Information only' end
  from extra x cross join ig_private.organic_settings s where s.singleton
    and not exists(select from records r where r.path=x.path)
  union all
  select '/careers/'||(j->>'slug'),coalesce((j->>'updated_at')::timestamptz,s.installed_at),
    'job',j->>'title',j->>'summary',null,null,'Vacancy'
  from ig_private.organic_settings s cross join (select public.ig_careers_public() data) jobs
    cross join lateral jsonb_array_elements(jobs.data->'jobs') j
  where s.singleton and jobs.data->'settings'->>'enabled'='true' and j->>'slug' ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
)
select path,revision,kind,original_title,original_description,proposed test_title,wording test_description,
  case when length(proposed) between 12 and 64 and length(wording) between 40 and 165
    and (proposed<>original_title or wording<>original_description)
    and (proposed||wording) !~ '[<>[:cntrl:]]' then null
    else coalesce(protection,'Original copy') end as monitor_reason
from choices;
create view ig_private.organic_targets with (security_invoker=true) as
  select path,revision,original_title,original_description,test_title,test_description
  from ig_private.organic_inventory where monitor_reason is null;
revoke all on ig_private.organic_inventory,ig_private.organic_targets,ig_private.organic_presets from public,anon,authenticated;

create or replace function ig_private.import_organic_pages(property text, first_day date, last_day date, pages jsonb)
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
    join ig_private.organic_inventory t on t.path=p.path
    on conflict (path,through_day) do update set clicks=excluded.clicks, impressions=excluded.impressions,
      position=excluded.position,imported_at=now();
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function ig_private.import_organic_pages(text,date,date,jsonb) from public,anon,authenticated;

create or replace function ig_private.run_organic_search() returns int
language plpgsql security invoker set search_path='' as $$
declare today date := (now() at time zone 'America/Los_Angeles')::date;
  active boolean; n int:=0;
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
      order by (w.impressions*0.02-w.clicks) desc,t.path
      on conflict do nothing;
    get diagnostics n=row_count;
  return n;
end $$;
revoke all on function ig_private.run_organic_search() from public,anon,authenticated;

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

create or replace function ig_private.organic_report() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.ig_require_staff_workspace();
  return (select jsonb_build_object('enabled',s.enabled,'last_run',s.last_run,
    'can_manage',ig_private.allowed('settings.manage'),
    'through_day',(select max(through_day) from ig_private.organic_windows),
    'inventory',(select coalesce(jsonb_agg(to_jsonb(info) order by info.impressions desc nulls last,info.path),'[]')
      from (select i.path,i.kind,i.original_title as title,i.revision,
        w.clicks,w.impressions,w.position,w.through_day,
        case when e.status is not null then e.status
          when i.monitor_reason is not null then i.monitor_reason
          when w.through_day is null then 'Awaiting Google'
          when w.through_day < (now() at time zone 'America/Los_Angeles')::date-4
            or w.through_day<>(select max(day) from ig_private.search_daily) then 'Awaiting update'
          when (i.revision at time zone 'America/Los_Angeles')::date>w.through_day-21 then 'New revision'
          when w.impressions<80 then 'Building sample'
          when w.position not between 4 and 20 or w.clicks*100.0/w.impressions>=2 then 'Monitoring'
          when not s.enabled then 'Paused'
          else 'Ready' end as state
        from ig_private.organic_inventory i
        left join ig_private.organic_tests e on e.path=i.path and e.revision=i.revision
        left join lateral (select * from ig_private.organic_windows w where w.path=i.path
          order by w.through_day desc limit 1) w on true) info),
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
        ) a on true order by e.status='testing' desc,e.started_at desc) t))
    from ig_private.organic_settings s where singleton);
end $$;

create or replace function ig_private.traffic_record(secret text,p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare k text:=p->>'rate_key'; dest text:=p->>'page'; src text:=p->>'channel'; action text:=p->>'event'; attempts integer;
begin
  if secret is null or length(secret)<40 or not exists(select 1 from ig_private.ingest_config where id and secret_hash=encode(extensions.digest(secret,'sha256'),'hex')) then
    raise exception 'Reporting unavailable' using errcode='42501';
  end if;
  if k is null or k !~ '^[0-9a-f]{64}$' or dest is null or length(dest)>220 or src is null or src not in ('Organic search','Paid search','Paid social','Email','Social','Referral','Direct / unknown')
    or action is null or action not in ('view','contact','whatsapp','phone','email') or jsonb_typeof(p->'entry') is distinct from 'boolean' then raise exception 'Invalid traffic event'; end if;
  -- An opted-in view can only retain an exact page from the live public register.
  if dest not in ('/gullu','/search','/residences') and not exists (
    select from ig_private.organic_inventory where path=dest
  ) then
    if dest ~ '^/(insights|opportunities|retail-leasing|horeca|our-work|leadership|careers|practices)/'
      then dest:='/'||split_part(dest,'/',2);
    else raise exception 'Invalid public page'; end if;
  end if;
  insert into ig_private.rate_limits(key,window_start,count) values('traffic:'||k,now(),1)
    on conflict(key) do update set window_start=case when rate_limits.window_start<now()-interval '1 minute' then now() else rate_limits.window_start end,
      count=case when rate_limits.window_start<now()-interval '1 minute' then 1 else rate_limits.count+1 end returning count into attempts;
  if attempts>100 then return; end if;
  insert into ig_private.traffic_daily as t(day,page,channel,views,visits,contacts)
    values((now() at time zone 'Asia/Kolkata')::date,dest,src,(action='view')::int,(action='view' and (p->>'entry')::boolean)::int,(action<>'view')::int)
    on conflict(day,page,channel) do update set views=t.views+excluded.views,visits=t.visits+excluded.visits,contacts=t.contacts+excluded.contacts;
end $$;
