create table ig_private.whatsapp_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
  verified boolean not null default false,
  project_updates boolean not null default false,
  practices text[] not null default '{}',
  challenge_hash bytea, challenge_until timestamptz,
  consent_at timestamptz not null default now()
);
create unique index whatsapp_verified_number on ig_private.whatsapp_preferences(phone) where verified;

create table ig_private.whatsapp_updates (
  id bigint generated always as identity primary key,
  user_id uuid not null references ig_private.whatsapp_preferences(user_id) on delete cascade,
  kind text not null check(kind in ('listing','enquiry','procurement')), record_id uuid not null,
  event_key text not null, consent_at timestamptz not null, created_at timestamptz not null default now(),
  state text not null default 'queued' check(state in ('queued','sending','accepted','rejected','unknown','skipped')),
  claimed_at timestamptz,
  unique(user_id,kind,record_id,event_key)
);
create index whatsapp_queued_updates on ig_private.whatsapp_updates(id) where state='queued';
create index whatsapp_daily_claims on ig_private.whatsapp_updates(claimed_at) where claimed_at is not null;
alter table ig_private.whatsapp_preferences enable row level security;
alter table ig_private.whatsapp_updates enable row level security;
revoke all on ig_private.whatsapp_preferences,ig_private.whatsapp_updates from public,anon,authenticated;

create function ig_private.whatsapp_preferences_action(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid(); pref ig_private.whatsapp_preferences; code uuid;
  number text := p->>'phone'; sectors text[]; updates boolean;
begin
  if uid is null or ig_private.allowed('account') is not true then raise exception 'Active account required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wa-account-'||uid::text,0));
  select * into pref from ig_private.whatsapp_preferences where user_id=uid for update;
  case p->>'action'
  when 'read' then null;
  when 'off' then delete from ig_private.whatsapp_preferences where user_id=uid; return '{}'::jsonb;
  when 'save' then
    if number is null or number !~ '^[1-9][0-9]{7,14}$' or jsonb_typeof(p->'project_updates') is distinct from 'boolean'
      or jsonb_typeof(p->'practices') is distinct from 'array' then raise exception 'Invalid WhatsApp preferences'; end if;
    sectors:=array(select distinct jsonb_array_elements_text(p->'practices'));
    updates:=(p->>'project_updates')::boolean;
    if array_position(sectors,null) is not null or not sectors <@ array['real-estate','retail-leasing','horeca']::text[]
      or (not updates and cardinality(sectors)=0) then raise exception 'Select a WhatsApp update type'; end if;
    if pref.verified and pref.phone=number then
      update ig_private.whatsapp_preferences set practices=sectors,project_updates=updates,consent_at=clock_timestamp() where user_id=uid returning * into pref;
    else
      code:=gen_random_uuid();
      insert into ig_private.whatsapp_preferences(user_id,phone,practices,project_updates,challenge_hash,challenge_until)
      values(uid,number,sectors,updates,extensions.digest(code::text,'sha256'),now()+interval '10 minutes')
      on conflict(user_id) do update set phone=excluded.phone,verified=false,practices=excluded.practices,
        project_updates=excluded.project_updates,challenge_hash=excluded.challenge_hash,challenge_until=excluded.challenge_until,
        consent_at=clock_timestamp() returning * into pref;
    end if;
  else raise exception 'Unknown preference action';
  end case;
  return jsonb_strip_nulls(jsonb_build_object('phone',pref.phone,'verified',pref.verified,
    'project_updates',pref.project_updates,'practices',pref.practices,'code',code));
end $$;
create function public.ig_whatsapp_preferences(p jsonb) returns jsonb language sql security invoker set search_path='' as $$
  select ig_private.whatsapp_preferences_action(p)
$$;
revoke all on function public.ig_whatsapp_preferences(jsonb),ig_private.whatsapp_preferences_action(jsonb) from public,anon;
grant execute on function public.ig_whatsapp_preferences(jsonb),ig_private.whatsapp_preferences_action(jsonb) to authenticated;

create function ig_private.whatsapp_sector(kind text) returns text language sql immutable set search_path='' as $$
 select case kind when 'opportunity' then 'real-estate' when 'retail_space' then 'retail-leasing'
   when 'retail_requirement' then 'retail-leasing' when 'product' then 'horeca' end
$$;
create function ig_private.whatsapp_enquiry_status(s text, adviser uuid) returns text language sql immutable set search_path='' as $$
 select case when s='closed' then 'Closed' when adviser is not null then 'With your advisory team' else 'Received for review' end
$$;
create function ig_private.enqueue_whatsapp_update() returns trigger language plpgsql security definer set search_path='' as $$
declare status_text text;
begin
  if tg_table_name='ig_public_content' then
    insert into ig_private.whatsapp_updates(user_id,kind,record_id,event_key,consent_at)
    select user_id,'listing',new.id,'published',consent_at from ig_private.whatsapp_preferences
      where verified and ig_private.whatsapp_sector(new.kind)=any(practices) on conflict do nothing;
  elsif tg_table_name='ig_procurement_requests' then
    if new.status is distinct from old.status or new.quote_version is distinct from old.quote_version then
      insert into ig_private.whatsapp_updates(user_id,kind,record_id,event_key,consent_at)
      select user_id,'procurement',new.id,new.version::text,consent_at from ig_private.whatsapp_preferences
        where user_id=new.user_id and verified and project_updates on conflict do nothing;
    end if;
  else
    status_text:=ig_private.whatsapp_enquiry_status(new.status,new.assigned_to);
    if status_text is distinct from ig_private.whatsapp_enquiry_status(old.status,old.assigned_to) then
      insert into ig_private.whatsapp_updates(user_id,kind,record_id,event_key,consent_at)
      select w.user_id,'enquiry',new.id,status_text,w.consent_at from ig_private.whatsapp_preferences w
        join auth.users u on u.id=w.user_id and u.email_confirmed_at is not null and lower(u.email)=lower(new.email)
        where w.verified and w.project_updates on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
revoke all on function ig_private.enqueue_whatsapp_update(),ig_private.whatsapp_sector(text),ig_private.whatsapp_enquiry_status(text,uuid) from public,anon,authenticated;
create trigger whatsapp_new_listing after insert on public.ig_public_content for each row execute function ig_private.enqueue_whatsapp_update();
create trigger whatsapp_procurement_update after update of status,quote_version on public.ig_procurement_requests for each row execute function ig_private.enqueue_whatsapp_update();
create trigger whatsapp_enquiry_update after update of status,assigned_to on public.ig_enquiries for each row execute function ig_private.enqueue_whatsapp_update();

create function ig_private.whatsapp_service(secret text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=p->>'action'; dest text:=p->>'sender'; uid uuid; job ig_private.whatsapp_updates;
 pref ig_private.whatsapp_preferences; payload jsonb; state text;
begin
 if ig_private.integration_server(secret) is not true then raise exception 'Integration server required' using errcode='42501';end if;
 if op in ('link','stop') then
   if dest is null or dest !~ '^[1-9][0-9]{7,14}$' then raise exception 'Invalid sender';end if;
   if op='stop' then
     delete from ig_private.whatsapp_preferences where phone=dest;
     return '{"ok":true}';
   end if;
   select user_id into uid from ig_private.whatsapp_preferences
     where phone=dest and not verified and challenge_until>now() and challenge_hash=extensions.digest(p->>'code','sha256') for update;
   if uid is null then return '{"ok":false}'; end if;
   if exists(select 1 from ig_private.whatsapp_preferences where phone=dest and verified) then return '{"ok":false}'; end if;
   update ig_private.whatsapp_preferences set verified=true,challenge_hash=null,challenge_until=null where user_id=uid;
   return '{"ok":true}';
 elsif op='finish' then
   state:=p->>'state';
   if state is null or state not in ('accepted','unknown','rejected','skipped') then raise exception 'Invalid receipt';end if;
   update ig_private.whatsapp_updates j set state=p->>'state' where j.id=(p->>'id')::bigint and j.state='sending';
   return '{}';
 elsif op is distinct from 'claim' then raise exception 'Unknown operation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('wa-daily-send-limit',0));
 if (select count(*) from ig_private.whatsapp_updates where claimed_at>now()-interval '24 hours')>=20 then return null; end if;
 select * into job from ig_private.whatsapp_updates j where j.state='queued' and j.created_at>now()-interval '24 hours'
   and case when j.kind='listing' then (p->>'listings')::boolean else (p->>'projects')::boolean end
   order by j.id for update skip locked limit 1;
 if job.id is null then return null; end if;
 select w.* into pref from ig_private.whatsapp_preferences w join public.ig_profiles pr on pr.id=w.user_id
   join auth.users u on u.id=w.user_id
   where w.user_id=job.user_id and w.verified and w.consent_at=job.consent_at and pr.status='active'
   and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   and pr.policy_version=(select version from public.ig_policy_releases where current);
 if pref.user_id is not null then
   if job.kind='listing' then
     select jsonb_build_object('kind',c.kind,'slug',c.slug,'title',c.title,'public_data',jsonb_build_object(
       'listing_status',c.public_data->'listing_status','availability',c.public_data->'availability',
       'listing_archived',c.public_data->'listing_archived','reference',c.public_data->'reference'))
     into payload from public.ig_public_content c where c.id=job.record_id and ig_private.whatsapp_sector(c.kind)=any(pref.practices);
   elsif pref.project_updates and job.kind='procurement' then
     select jsonb_build_array('HORECA procurement',r.reference,initcap(r.status)) into payload from public.ig_procurement_requests r
       where r.id=job.record_id and r.user_id=pref.user_id and r.version::text=job.event_key;
   elsif pref.project_updates and job.kind='enquiry' then
     select jsonb_build_array('advisory',e.id::text,job.event_key) into payload from public.ig_enquiries e
       join auth.users u on u.id=pref.user_id and u.email_confirmed_at is not null and lower(u.email)=lower(e.email)
       where e.id=job.record_id and ig_private.whatsapp_enquiry_status(e.status,e.assigned_to)=job.event_key;
   end if;
 end if;
 if payload is null then update ig_private.whatsapp_updates set state='skipped' where id=job.id; return '{"skip":true}'; end if;
 update ig_private.whatsapp_updates set state='sending',claimed_at=now() where id=job.id;
 return jsonb_build_object('id',job.id,'phone',pref.phone,'kind',job.kind,'payload',payload);
end $$;
create function public.ig_whatsapp_service(secret text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select ig_private.whatsapp_service(secret,p)
$$;
revoke all on function ig_private.whatsapp_service(text,jsonb),public.ig_whatsapp_service(text,jsonb) from public,authenticated;
grant execute on function ig_private.whatsapp_service(text,jsonb),public.ig_whatsapp_service(text,jsonb) to anon;
