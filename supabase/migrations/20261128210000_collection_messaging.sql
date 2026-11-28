alter table ig_private.integration_config drop constraint integration_config_id_check,
  add constraint integration_config_id_check check (id in
  ('business','resend','razorpay','fast2sms','openai','runway','google_mail','aisensy','collection_sms'));
insert into ig_private.integration_config(id,mode,settings) values
  ('aisensy','disabled','{"campaign_name":"","variable_order":"amount,reference,link","daily_request_limit":20}'),
  ('collection_sms','disabled','{"sender_id":"","entity_id":"","template_id":"","message_id":"","template_text":"","variable_order":"amount,reference,link","dlt_approved":false,"daily_request_limit":20}');

create table ig_private.collection_messages (
  id uuid primary key, collection_id uuid not null references public.ig_collection_links(id),
  channel text not null check(channel in ('sms','whatsapp')), phone text not null,
  actor uuid not null, permission text not null, created_at timestamptz not null default now(),
  state text not null default 'sending' check(state in ('sending','accepted','unknown','rejected')),
  provider_id text
);
create index collection_messages_recent on ig_private.collection_messages(channel,created_at);
create index collection_messages_by_link on ig_private.collection_messages(collection_id,created_at desc);
alter table ig_private.collection_messages enable row level security;
revoke all on ig_private.collection_messages from public,anon,authenticated;

create function ig_private.collection_message(secret text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  item public.ig_collection_links;
  job ig_private.collection_messages;
  config ig_private.integration_config;
  method text := p->>'channel';
  destination text := p->>'phone';
  op text := p->>'operation';
begin
  if ig_private.integration_server(secret) is not true or auth.uid() is null then
    raise exception 'Staff server request required' using errcode='42501';
  end if;
  select * into item from public.ig_collection_links where id=(p->>'id')::uuid for update;
  if item.id is null or ig_private.collection_allowed(item.practice) is not true then
    raise exception 'Collection permission required' using errcode='42501';
  end if;
  if op='history' then
    return jsonb_build_object('available',jsonb_build_object(
      'whatsapp',exists(select 1 from ig_private.integration_config where id='aisensy' and mode='enabled'),
      'sms',exists(select 1 from ig_private.integration_config where id='collection_sms' and mode='enabled')
    ),'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from
      (select channel,right(phone,4) as ending,state,created_at from ig_private.collection_messages
       where collection_id=item.id order by created_at desc limit 10) h),'[]'));
  end if;
  select * into job from ig_private.collection_messages where id=(p->>'request_id')::uuid;
  if job.id is not null and (job.actor<>auth.uid() or job.collection_id<>item.id or job.phone is distinct from destination or job.channel is distinct from method) then
    raise exception 'Message reference mismatch';
  end if;
  if op='finish' and job.state='sending' and p->>'state' in ('accepted','unknown','rejected') then
    update ig_private.collection_messages set state=p->>'state',provider_id=left(p->>'provider_id',150) where id=job.id;
    return jsonb_build_object('state',p->>'state');
  end if;
  if op is distinct from 'claim' then raise exception 'Invalid message operation'; end if;
  if job.id is not null then return jsonb_build_object('state',job.state); end if;
  if method is null or method not in ('sms','whatsapp') or destination is null or destination !~ '^\+[1-9][0-9]{7,14}$'
    or (method='sms' and destination !~ '^\+91[6-9][0-9]{9}$')
    or coalesce(length(trim(p->>'permission')),0) not between 12 and 300 then raise exception 'Invalid recipient or permission'; end if;
  if item.mode<>'live' or item.amount_paid<>0 or not ig_private.collection_emailable(item.id) then raise exception 'Collection is no longer payable'; end if;
  select * into config from ig_private.integration_config where id=case method when 'sms' then 'collection_sms' else 'aisensy' end for update;
  if config.mode is distinct from 'enabled' or config.version is distinct from (p->>'version')::int then raise exception 'Payment messaging settings changed. Refresh and try again.'; end if;
  if exists(select 1 from ig_private.collection_messages where collection_id=item.id and channel=method and phone=destination and
    (state in ('sending','unknown') or (state='accepted' and created_at>now()-interval '1 minute'))) then
    raise exception 'A recent or unconfirmed send exists. Check message history and the provider receipt.';
  end if;
  if (select count(*) from ig_private.collection_messages where channel=method and created_at>now()-interval '24 hours')>=coalesce((config.settings->>'daily_request_limit')::int,20) then raise exception 'Daily messaging limit reached'; end if;
  insert into ig_private.collection_messages(id,collection_id,channel,phone,actor,permission)
    values((p->>'request_id')::uuid,item.id,method,destination,auth.uid(),trim(p->>'permission'));
  return '{"claimed":true}'::jsonb;
end $$;
create function public.ig_collection_message(secret text,p jsonb) returns jsonb
language sql security invoker set search_path='' as $$select ig_private.collection_message(secret,p)$$;
revoke all on function ig_private.collection_message(text,jsonb), public.ig_collection_message(text,jsonb) from public,anon;
grant execute on function ig_private.collection_message(text,jsonb), public.ig_collection_message(text,jsonb) to authenticated;
