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
