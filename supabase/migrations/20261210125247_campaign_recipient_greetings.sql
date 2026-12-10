-- Store staff-approved greeting names against their exact selected addresses.
alter table public.ig_campaigns add column if not exists recipient_names jsonb not null default '{}'::jsonb
  check (jsonb_typeof(recipient_names)='object');

do $migration$
declare
  manage_sql text := pg_get_functiondef('ig_private.campaign_manage(jsonb)'::regprocedure);
  runtime_sql text := pg_get_functiondef('ig_private.campaign_runtime(text,jsonb)'::regprocedure);
  save_anchor constant text := 'update public.ig_campaigns set audience_mode=mode,selected_emails=emails,';
  claim_anchor constant text := '''recipient'',j.recipient,''subject'',c.subject';
begin
  if strpos(manage_sql,'recipient_names=')=0 then
    if strpos(manage_sql,save_anchor)=0 then raise exception 'Unexpected campaign save definition'; end if;
    execute replace(manage_sql,save_anchor,$save$
      if p ? 'recipient_names' and jsonb_typeof(p->'recipient_names') is distinct from 'object' then
        raise exception 'Recipient names must be keyed by email address';
      end if;
      if exists(select from jsonb_each(coalesce(p->'recipient_names','{}'::jsonb)) pair
        where jsonb_typeof(pair.value)<>'string' or length(pair.value#>>'{}')>120 or (pair.value#>>'{}') ~ '[[:cntrl:]]') then
        raise exception 'Provide a single greeting name of up to 120 characters per address';
      end if;
      update public.ig_campaigns set audience_mode=mode,selected_emails=emails,
        recipient_names=coalesce((select jsonb_object_agg(pair.key,btrim(pair.value))
          from jsonb_each_text(coalesce(p->'recipient_names',c.recipient_names,'{}'::jsonb)) pair
          where pair.key=any(emails)),'{}'::jsonb),
    $save$);
  end if;
  if strpos(runtime_sql,'''recipient_name''')=0 then
    if strpos(runtime_sql,claim_anchor)=0 then raise exception 'Unexpected campaign worker definition'; end if;
    execute replace(runtime_sql,claim_anchor,$claim$
      'recipient',j.recipient,'recipient_name',case when c.audience_mode='selected' then c.recipient_names->>j.recipient
        else (select pr.display_name from public.ig_profiles pr where pr.id=j.user_id and pr.status='active') end,
      'subject',c.subject$claim$);
  end if;
end
$migration$;
