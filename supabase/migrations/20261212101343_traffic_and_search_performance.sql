-- Daily public-site totals. No visitor IDs, form fields, query strings or referring URLs.
create table ig_private.traffic_daily (
  day date not null, page text not null, channel text not null,
  views bigint not null default 0, visits bigint not null default 0, contacts bigint not null default 0,
  primary key(day,page,channel)
);
create table ig_private.search_daily (
  day date primary key, clicks integer not null check(clicks>=0), impressions integer not null check(impressions>=0 and clicks<=impressions),
  position numeric check(position>=0), refreshed_at timestamptz not null default now()
);
create table ig_private.traffic_start (singleton boolean primary key default true check(singleton), started_at timestamptz not null default now());
insert into ig_private.traffic_start(singleton) values(true);
alter table ig_private.traffic_daily enable row level security;
alter table ig_private.search_daily enable row level security;
alter table ig_private.traffic_start enable row level security;
revoke all on ig_private.traffic_daily,ig_private.search_daily,ig_private.traffic_start from public,anon,authenticated;

create function ig_private.traffic_record(secret text,p jsonb) returns void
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
  elsif dest not in ('/','/about','/careers','/contact','/get-app','/gullu','/horeca','/insights','/leadership','/nda','/opportunities','/our-work','/practices','/projects','/residences','/retail-leasing','/search','/valuation') then raise exception 'Invalid public page'; end if;
  insert into ig_private.rate_limits(key,window_start,count) values('traffic:'||k,now(),1)
    on conflict(key) do update set window_start=case when rate_limits.window_start<now()-interval '1 minute' then now() else rate_limits.window_start end,
      count=case when rate_limits.window_start<now()-interval '1 minute' then 1 else rate_limits.count+1 end returning count into attempts;
  if attempts>100 then return; end if;
  insert into ig_private.traffic_daily as t(day,page,channel,views,visits,contacts)
    values((now() at time zone 'Asia/Kolkata')::date,dest,src,(action='view')::int,(action='view' and (p->>'entry')::boolean)::int,(action<>'view')::int)
    on conflict(day,page,channel) do update set views=t.views+excluded.views,visits=t.visits+excluded.visits,contacts=t.contacts+excluded.contacts;
end $$;
-- Expire the rotating anti-abuse counters even on quiet days.
select cron.schedule('ig-traffic-counter-cleanup','47 20 * * *', $job$delete from ig_private.rate_limits where key like 'traffic:%' and window_start < now()-interval '2 days'$job$);
create function public.ig_record_traffic(secret text,p jsonb) returns void language sql security invoker set search_path='' as $$select ig_private.traffic_record(secret,p)$$;
revoke all on function ig_private.traffic_record(text,jsonb),public.ig_record_traffic(text,jsonb) from public,anon,authenticated;
grant execute on function ig_private.traffic_record(text,jsonb),public.ig_record_traffic(text,jsonb) to anon;

-- A restricted import path for verified Search Console daily aggregate exports.
create function ig_private.import_search_days(rows_json jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare imported int;
begin
  if jsonb_typeof(rows_json) is distinct from 'array' or jsonb_array_length(rows_json) not between 1 and 500 then raise exception 'Expected 1 to 500 daily totals'; end if;
  insert into ig_private.search_daily(day,clicks,impressions,position)
    select r.day,r.clicks,r.impressions,r.position from jsonb_to_recordset(rows_json) as r(day date, clicks int, impressions int, position numeric)
    on conflict(day) do update set clicks=excluded.clicks, impressions=excluded.impressions, position=excluded.position, refreshed_at=now();
  get diagnostics imported=row_count;
  return imported;
end $$;
revoke all on function ig_private.import_search_days(jsonb) from public,anon,authenticated;

create function ig_private.traffic_report(span int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  start_day date;
  launched date;
  search_end date;
  result jsonb;
begin
  perform public.ig_require_staff_workspace();
  if span is null or span not in (7,28,90) then raise exception 'Choose 7, 28 or 90 days'; end if;
  start_day:=today-2*span;
  select (started_at at time zone 'Asia/Kolkata')::date into launched from ig_private.traffic_start where singleton;
  select max(day) into search_end from ig_private.search_daily;
  with t as (
    select day,sum(views) as views,sum(visits) as visits,sum(contacts) as contacts from ig_private.traffic_daily where day>=start_day group by day
  ), e as (
    select (created_at at time zone 'Asia/Kolkata')::date as day,count(*) as enquiries from public.ig_enquiries
    where created_at >= (start_day::timestamp at time zone 'Asia/Kolkata') group by 1
  ), days as (
    select start_day+i as day from generate_series(0,2*span) i
  ), daily as (
    select d.day,case when d.day>=launched then coalesce(t.views,0) end as views,
      case when d.day>=launched then coalesce(t.visits,0) end as visits,case when d.day>=launched then coalesce(t.contacts,0) end as contacts,coalesce(e.enquiries,0) as enquiries
    from days d left join t using(day) left join e using(day) order by d.day
  ), channels as (
    select channel,sum(views) as views,sum(visits) as visits,sum(contacts) as contacts from ig_private.traffic_daily where day>=today-span and day<today group by channel order by visits desc,views desc
  ), pages as (
    select page,sum(views) as views,sum(visits) as entries,sum(contacts) as contacts from ig_private.traffic_daily where day>=today-span and day<today group by page order by views desc limit 12
  ), runs as (
    select r.status,r.finished_at,r.title,c.slug,(r.finished_at at time zone 'America/Los_Angeles')::date as search_day,(r.finished_at at time zone 'Asia/Kolkata')::date as site_day
    from ig_private.perspective_runs r left join public.ig_public_content c on c.id=r.content_id and c.kind='article'
    where r.finished_at is not null order by r.finished_at desc limit 12
  ), impact as (
    select r.status,r.finished_at,r.title,r.slug,
      case when r.status='published' and r.search_day+7<=search_end then (select case when count(*)=7 then sum(clicks) end from ig_private.search_daily where day between r.search_day-7 and r.search_day-1) end as before_clicks,
      case when r.status='published' and r.search_day+7<=search_end then (select case when count(*)=7 then sum(clicks) end from ig_private.search_daily where day between r.search_day+1 and r.search_day+7) end as after_clicks,
      case when r.status='published' and r.site_day+7<today then (select count(*) from public.ig_enquiries where created_at >= ((r.site_day-7)::timestamp at time zone 'Asia/Kolkata') and created_at < (r.site_day::timestamp at time zone 'Asia/Kolkata')) end as before_leads,
      case when r.status='published' and r.site_day+7<today then (select count(*) from public.ig_enquiries where created_at >= ((r.site_day+1)::timestamp at time zone 'Asia/Kolkata') and created_at < ((r.site_day+8)::timestamp at time zone 'Asia/Kolkata')) end as after_leads,
      case when r.status='published' and r.slug is not null and r.site_day>=launched and r.site_day+7<today then (select coalesce(sum(views),0) from ig_private.traffic_daily where page='/insights/'||r.slug and day between r.site_day+1 and r.site_day+7) end as article_views
    from runs r
  )
  select jsonb_build_object('today',today,'started',launched,'days',(select jsonb_agg(d order by d.day) from daily d),
    'channels',coalesce((select jsonb_agg(c order by c.visits desc,c.views desc) from channels c),'[]'),
    'pages',coalesce((select jsonb_agg(p order by p.views desc) from pages p),'[]'),
    'search',coalesce((select jsonb_agg(s order by s.day) from ig_private.search_daily s where s.day>search_end-2*span),'[]'),
    'search_end',search_end,'runs',coalesce((select jsonb_agg(i order by i.finished_at desc) from impact i),'[]'),
    'schedule',(select jsonb_build_object('enabled',enabled,'next_at',next_at,'cadence_days',cadence_days) from ig_private.intelligence_settings where id),
    'featured',(select jsonb_build_object('impressions',count(*) filter(where event='impression'),'opens',count(*) filter(where event='open')) from ig_private.listing_feature_events where happened_at>=((today-span)::timestamp at time zone 'Asia/Kolkata') and happened_at<(today::timestamp at time zone 'Asia/Kolkata'))) into result;
  return result;
end $$;
create function public.ig_traffic_report(span int default 7) returns jsonb language sql stable security invoker set search_path='' as $$ select ig_private.traffic_report(span) $$;
revoke all on function ig_private.traffic_report(int),public.ig_traffic_report(int) from public,anon,authenticated;
grant execute on function ig_private.traffic_report(int),public.ig_traffic_report(int) to authenticated;
