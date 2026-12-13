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
