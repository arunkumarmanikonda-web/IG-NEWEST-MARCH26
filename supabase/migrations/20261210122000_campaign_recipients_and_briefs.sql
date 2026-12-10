alter table public.ig_clients add column client_type text not null default 'Unclassified'
 check (client_type in ('Unclassified','Company','Individual','Investor','Developer','Owner','Operator','Brand / tenant','Adviser','Other'));

-- Use the same CRM permission, optimistic version check and transaction as the original save.
alter function ig_private.client_manage(jsonb) rename to client_manage_before_classification;
revoke all on function ig_private.client_manage_before_classification(jsonb) from public,anon,authenticated;
create function ig_private.client_manage(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result := ig_private.client_manage_before_classification(p);
 if p->>'action'='client_save' and p ? 'client_type' then
  update public.ig_clients set client_type=p->>'client_type' where id=(result->>'id')::uuid;
  result := result || jsonb_build_object('client_type',p->>'client_type');
 end if;
 return result;
end $$;
revoke all on function ig_private.client_manage(jsonb) from public,anon;
grant execute on function ig_private.client_manage(jsonb) to authenticated;
create or replace function public.ig_client_manage(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select ig_private.client_manage(p)$$;

alter table public.ig_campaigns
 add column audience_mode text not null default 'subscribers' check(audience_mode in ('subscribers','selected')),
 add column selected_emails text[] not null default '{}',
 add column listing_id uuid,
 add column listing_version integer,
 add column listing_slug text,
 add constraint campaign_brief_identity check ((listing_id is null and listing_version is null and listing_slug is null) or
 (listing_id is not null and listing_version is not null and listing_version>0 and listing_slug is not null));
alter table ig_private.campaign_deliveries alter column user_id drop not null;
create unique index campaign_delivery_address on ig_private.campaign_deliveries(campaign_id,recipient);
create index campaign_address_history on ig_private.campaign_deliveries(recipient,sent_at desc);
-- An external marketing withdrawal does not block transactional documents or receipts.
create table ig_private.campaign_withdrawals(email text primary key, withdrawn_at timestamptz not null default now());
alter table ig_private.campaign_withdrawals enable row level security;
revoke all on ig_private.campaign_withdrawals from public,anon,authenticated;

create function ig_private.selected_campaign_eligible(address text, practice text) returns boolean
language sql stable security definer set search_path='' as $$
 select not exists(select from ig_private.email_suppressions where email=address)
 and not exists(select from ig_private.campaign_withdrawals where email=address)
 and not exists(
  select from auth.users u left join public.ig_profiles pr on pr.id=u.id
  left join lateral (select granted,practices from public.ig_consents where user_id=u.id and purpose='email_marketing' order by id desc limit 1) pref on true
  where lower(u.email)=address and (u.deleted_at is not null or u.banned_until>now() or pr.status is distinct from 'active'
    or pref.granted is false or (pref.granted and not (practice=any(pref.practices)))))
$$;
revoke all on function ig_private.selected_campaign_eligible(text,text) from public,anon,authenticated;

create function ig_private.campaign_audience(c public.ig_campaigns)
returns table(recipient text,user_id uuid) language plpgsql stable security definer set search_path='' as $$
begin
 if c.audience_mode='selected' then
  return query select address,(select u.id from auth.users u where lower(u.email)=address and u.deleted_at is null order by u.id limit 1)
   from unnest(c.selected_emails) address where ig_private.selected_campaign_eligible(address,c.practice);
 else
  return query select lower(u.email),u.id from auth.users u where ig_private.campaign_eligible(u.id,c.practice)
    and not exists(select from ig_private.campaign_withdrawals w where w.email=lower(u.email));
 end if;
end $$;
revoke all on function ig_private.campaign_audience(public.ig_campaigns) from public,anon,authenticated;

create function ig_private.campaign_job_eligible(c public.ig_campaigns, j ig_private.campaign_deliveries)
returns boolean language sql stable security definer set search_path='' as $$
 select (c.listing_id is null or exists(select from public.ig_public_content l where l.id=c.listing_id and l.version=c.listing_version))
 and (j.user_id is null or exists(select from auth.users u where u.id=j.user_id and lower(u.email)=j.recipient))
 and not exists(select from ig_private.campaign_withdrawals w where w.email=j.recipient)
 and case when c.audience_mode='selected' then j.recipient=any(c.selected_emails) and ig_private.selected_campaign_eligible(j.recipient,c.practice)
 else ig_private.campaign_eligible(j.user_id,c.practice) end
$$;
revoke all on function ig_private.campaign_job_eligible(public.ig_campaigns,ig_private.campaign_deliveries) from public,anon,authenticated;

create or replace function ig_private.campaign_manage(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text=p->>'action';c public.ig_campaigns;n integer; emails text[]; mode text; listing public.ig_public_content; listing_practice text; eligible_emails text[]; fingerprint text; begin
 if a='save' and nullif(p->>'id','') is null then
  if not ig_private.campaign_allowed(p->>'practice') then raise exception 'Marketing practice permission required' using errcode='42501';end if;
  if (select count(*) from public.ig_campaigns where created_by=auth.uid() and created_at>now()-interval '1 day')>=20 then raise exception 'Daily draft limit reached';end if;
 else select * into c from public.ig_campaigns where id=(p->>'id')::uuid for update;if c.id is null or not ig_private.campaign_allowed(c.practice) then raise exception 'Campaign access denied' using errcode='42501';end if;
 end if;
 if a in ('preview','activate') then
  select coalesce(array_agg(recipient order by recipient),'{}') into eligible_emails from ig_private.campaign_audience(c);
  n=cardinality(eligible_emails);
  fingerprint=md5(array_to_json(eligible_emails)::text);
 end if;
 if a='preview' then

  return jsonb_build_object('eligible',n,'excluded',case when c.audience_mode='selected' then cardinality(c.selected_emails)-n else 0 end,'audience_key',fingerprint,'version',c.version,'limit',500,'frequency','At most two campaigns per seven days, with 24 hours between messages');
 elsif a='stats' then return coalesce((select jsonb_object_agg(status,n) from(select status,count(*) n from ig_private.campaign_deliveries where campaign_id=c.id group by status)t),'{}');
 elsif a='save' then
  if length(coalesce(p->>'title','')) not between 2 and 180 or length(coalesce(p->>'subject','')) not between 2 and 180 or (p->>'subject')~E'[\r\n]' or length(coalesce(p->>'body','')) not between 20 and 12000 then raise exception 'Provide a title, one-line subject and a message of 20–12,000 characters';end if;
  if p->>'practice' not in('real-estate','transaction-advisory','debt-special-situations','hospitality','retail-leasing','entertainment','horeca') then raise exception 'Select a practice';end if;
  mode=coalesce(p->>'audience_mode',c.audience_mode,'subscribers');
  if mode not in ('selected','subscribers') then raise exception 'Choose an audience';end if;
  emails=coalesce(c.selected_emails,'{}');
  if p ? 'selected_emails' then
   if jsonb_typeof(p->'selected_emails') is distinct from 'array' or jsonb_array_length(p->'selected_emails')>500 then raise exception 'Select up to 500 recipients';end if;
   select coalesce(array_agg(distinct lower(trim(v)) order by lower(trim(v))),'{}') into emails from jsonb_array_elements_text(p->'selected_emails') v;
   if exists(select from unnest(emails) e where e is null or length(e)>254 or e !~ '^[^[:space:]<>,;@]+@[^[:space:]<>,;@]+[.][^[:space:]<>,;@]+$') then raise exception 'Invalid recipient email';end if;
  end if;
  if mode='subscribers' then emails='{}';end if;
  if p ? 'listing_id' and nullif(p->>'listing_id','') is not null then
   select live.* into listing from public.ig_public_content live where live.id=(p->>'listing_id')::uuid and live.kind in ('opportunity','project','product','retail_space','retail_requirement');
   select practice into listing_practice from public.ig_content where id=listing.id;
   if listing.id is null or listing.version is distinct from (p->>'listing_version')::int or listing_practice is distinct from coalesce(c.practice,p->>'practice') then raise exception 'Listing changed. Select its published revision again.';end if;
  end if;
  if c.id is null then insert into public.ig_campaigns(title,practice,subject,body,created_by) values(p->>'title',p->>'practice',p->>'subject',p->>'body',auth.uid()) returning * into c;
  elsif c.status<>'draft' or c.version is distinct from (p->>'version')::integer then raise exception 'Only the current unpublished draft can be edited' using errcode='40001';
  else update public.ig_campaigns set title=p->>'title',subject=p->>'subject',body=p->>'body',version=version+1,updated_at=now() where id=c.id returning * into c;end if;
  update public.ig_campaigns set audience_mode=mode,selected_emails=emails,
    listing_id=case when p ? 'listing_id' then listing.id else c.listing_id end,
    listing_version=case when p ? 'listing_id' then listing.version else c.listing_version end,
    listing_slug=case when p ? 'listing_id' then listing.slug else c.listing_slug end where id=c.id returning * into c;
 elsif a in('activate','pause','resume') then
  if a in ('activate','resume') and not ig_private.campaign_delivery_enabled() then raise exception 'Campaign sending is disabled' using errcode='42501';end if;
  if not exists(select 1 from public.ig_profiles where id=auth.uid() and 'owner'=any(roles)) then raise exception 'Owner approval required to release campaigns' using errcode='42501';end if;
  if c.version is distinct from (p->>'version')::integer then raise exception 'Campaign changed; review again' using errcode='40001';end if;
  if a='activate' then
   if c.status<>'draft' or (p->>'reviewed')::boolean is distinct from true then raise exception 'Review the exact campaign before activation';end if;

   if c.listing_id is not null and not exists(select from public.ig_public_content l where l.id=c.listing_id and l.version=c.listing_version) then raise exception 'The published listing changed. Select and review its current brief.';end if;
   if c.audience_mode='selected' and ((p->>'permission_confirmed')::boolean is distinct from true or fingerprint is distinct from p->>'audience_key') then raise exception 'Review the selected recipients and confirm permission before release.';end if;
   if p ? 'audience_key' and fingerprint is distinct from p->>'audience_key' then raise exception 'Audience changed. Preview again.';end if;
   if n=0 or n>500 or n is distinct from (p->>'audience_count')::integer then raise exception 'Audience changed or is outside 1–500 recipients. Preview it again.';end if;
   insert into ig_private.campaign_deliveries(campaign_id,user_id,recipient) select c.id,aud.user_id,aud.recipient from ig_private.campaign_audience(c) aud where aud.recipient=any(eligible_emails);
   get diagnostics n=row_count; if n<>(p->>'audience_count')::integer then raise exception 'Audience changed. Preview again.';end if;
   update public.ig_campaigns set status='active',approved_by=auth.uid(),approved_at=now(),version=version+1,updated_at=now() where id=c.id returning * into c;
  elsif a='pause' and c.status='active' then update public.ig_campaigns set status='paused',version=version+1,updated_at=now() where id=c.id returning * into c;
  elsif a='resume' and c.status='paused' then update public.ig_campaigns set status='active',version=version+1,updated_at=now() where id=c.id returning * into c;
  else raise exception 'Invalid campaign transition';end if;
 else raise exception 'Unknown campaign operation';end if;
 perform ig_private.record_audit('campaign.'||a,c.id::text,jsonb_strip_nulls(jsonb_build_object('version',c.version,'audience_mode',c.audience_mode,'permission_confirmed',case when a='activate' and c.audience_mode='selected' then true end)));return to_jsonb(c);
end $$;

create or replace function ig_private.campaign_runtime(secret text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text=p->>'action';j ig_private.campaign_deliveries;c public.ig_campaigns;result jsonb='[]';lease uuid;begin
 if not ig_private.integration_server(secret) then raise exception 'Server authorisation required' using errcode='42501';end if;
 if a in ('claim','prepare') and not ig_private.campaign_delivery_enabled() then
  if a='claim' then return '[]'::jsonb;else return null;end if;
 end if;
 if a='event' then
  if p->>'event' not in('email.delivered','email.bounced','email.complained','email.suppressed','email.failed') then return '{"ok":true}';end if;
  if length(coalesce(p->>'event_id','')) not between 1 and 200 or length(coalesce(p->>'provider_id','')) not between 1 and 100 then raise exception 'Invalid provider event';end if;
  insert into ig_private.campaign_events(id,provider_id,event_type) values(p->>'event_id',p->>'provider_id',p->>'event') on conflict(id) do nothing;perform ig_private.campaign_apply(p->>'provider_id');return '{"ok":true}';
 elsif a='unsubscribe' then
  select * into j from ig_private.campaign_deliveries where id=(p->>'id')::uuid;if j.id is null then return '{"ok":true}';end if;
  if j.user_id is null or not exists(select from auth.users u where u.id=j.user_id and lower(u.email)=j.recipient) then
   insert into ig_private.campaign_withdrawals(email) values(j.recipient) on conflict do nothing;
  else
   insert into public.ig_consents(user_id,purpose,granted,version,practices,policy_hash) select j.user_id,'email_marketing',false,version,'{}',sha256 from public.ig_policy_releases where current;
  end if;
  update ig_private.campaign_deliveries set status='suppressed',lease_token=null where (recipient=j.recipient or user_id=j.user_id) and status in('queued','sending');return '{"ok":true}';
 elsif a='claim' then
  perform pg_advisory_xact_lock(7193342);
  update ig_private.campaign_deliveries set status='failed',lease_token=null where status in('queued','sending') and first_attempt<now()-interval '23 hours';
  for j in select d.* from ig_private.campaign_deliveries d join public.ig_campaigns camp on camp.id=d.campaign_id where camp.status='active' and d.attempts<5 and d.next_attempt<=now() and (d.status='queued' or (d.status='sending' and d.lease_until<now())) order by d.created_at limit 4 for update of d skip locked loop
   select * into c from public.ig_campaigns where id=j.campaign_id;
   if not ig_private.campaign_job_eligible(c,j) then update ig_private.campaign_deliveries set status='suppressed' where id=j.id;continue;end if;
   if (select count(*) from ig_private.campaign_deliveries where (recipient=j.recipient or user_id=j.user_id) and id<>j.id and ((sent_at>now()-interval '7 days') or (status='sending' and lease_until>now())))>=2 or exists(select 1 from ig_private.campaign_deliveries where (recipient=j.recipient or user_id=j.user_id) and id<>j.id and (sent_at>now()-interval '24 hours' or (status='sending' and lease_until>now()))) then update ig_private.campaign_deliveries set next_attempt=now()+interval '24 hours' where id=j.id;continue;end if;
   lease=gen_random_uuid();update ig_private.campaign_deliveries set status='sending',lease_token=lease,lease_until=now()+interval '5 minutes',attempts=attempts+1,first_attempt=coalesce(first_attempt,now()) where id=j.id;
   result=result||jsonb_build_array(jsonb_build_object('id',j.id,'lease_token',lease,'recipient',j.recipient,'subject',c.subject,'body',c.body,'audience_mode',c.audience_mode,'listing_id',c.listing_id,'listing_version',c.listing_version,'listing_slug',c.listing_slug));
  end loop;
  update public.ig_campaigns cc set status='completed',version=version+1,updated_at=now() where cc.status='active' and not exists(select from ig_private.campaign_deliveries dd where dd.campaign_id=cc.id and dd.status in ('queued','sending'));
  return result;
 end if;
 select * into j from ig_private.campaign_deliveries where id=(p->>'id')::uuid for update;
 if j.id is null or j.lease_token is distinct from (p->>'lease_token')::uuid or j.status<>'sending' or j.lease_until<now() then raise exception 'Delivery lease expired';end if;
 select * into c from public.ig_campaigns where id=j.campaign_id;
 if a='prepare' then
  if c.status<>'active' or not ig_private.campaign_job_eligible(c,j) then update ig_private.campaign_deliveries set status='suppressed',lease_token=null where id=j.id;return null;end if;
  if j.payload is null then update ig_private.campaign_deliveries set payload=p->'payload' where id=j.id returning * into j;end if;return j.payload;
 elsif a='finish' then
  if nullif(p->>'provider_id','') is not null then update ig_private.campaign_deliveries set status='sent',provider_id=p->>'provider_id',sent_at=now(),lease_token=null where id=j.id;perform ig_private.campaign_apply(p->>'provider_id');
  else update ig_private.campaign_deliveries set status=case when attempts>=5 then 'failed' else 'queued' end,next_attempt=now()+make_interval(mins=>greatest(2,attempts*attempts)),lease_token=null where id=j.id;end if;
  if not exists(select 1 from ig_private.campaign_deliveries where campaign_id=c.id and status in('queued','sending')) then update public.ig_campaigns set status='completed',version=version+1,updated_at=now() where id=c.id and status='active';end if;
  return '{"ok":true}';
 end if;raise exception 'Unknown campaign runtime operation';
end $$;

-- A verified user administrator may also pick existing client accounts. Return only picker fields.
create function ig_private.campaign_accounts() returns table(id uuid,name text,email text,company text)
language sql stable security definer set search_path='' as $$
 select pr.id,pr.display_name,u.email::text,pr.company
 from public.ig_profiles pr join auth.users u on u.id=pr.id
 where ig_private.allowed('users.manage') and pr.roles <@ array['client','vendor'] and 'client'=any(pr.roles)
 and u.deleted_at is null and u.email_confirmed_at is not null and pr.status='active'
 and (u.banned_until is null or u.banned_until<=now()) and ig_private.signup_signal(pr.display_name,u.email) is null
$$;
create function public.ig_campaign_accounts() returns table(id uuid,name text,email text,company text)
language sql stable security invoker set search_path='' as $$select * from ig_private.campaign_accounts()$$;
revoke all on function ig_private.campaign_accounts(), public.ig_campaign_accounts() from public,anon;
grant execute on function ig_private.campaign_accounts(), public.ig_campaign_accounts() to authenticated;

-- Upgrade an unambiguous legacy draft produced from the same published copy.
-- Sent campaigns and custom drafts retain their original content.
with links as (
 select l.*,case l.kind when 'opportunity' then '/opportunities/' when 'product' then '/horeca/products/' when 'project' then '/our-work/' end as prefix
 from public.ig_public_content l where l.kind in ('opportunity','product','project')
)
update public.ig_campaigns c set listing_id=l.id,listing_version=l.version,listing_slug=l.slug,version=c.version+1,updated_at=now()
from links l join public.ig_content source on source.id=l.id
where c.status='draft' and c.listing_id is null and c.practice=source.practice and c.subject=l.title
 and ('https://indiagully.com'||l.prefix||l.slug)=any(regexp_split_to_array(c.body,'[[:space:]]+'))
 and (l.summary='' or strpos(c.body,l.summary)>0);
