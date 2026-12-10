-- Transaction-local fixtures, no provider calls.
begin;
do $$
declare owner_uid uuid; sid uuid; c jsonb; pr jsonb; ticket jsonb; frozen jsonb; k text=repeat('f',64); client jsonb; source public.ig_public_content;
begin
 select u.id,s.id into owner_uid,sid from auth.users u join auth.sessions s on s.user_id=u.id where u.email='akm@indiagully.com' limit 1;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_uid,'session_id',sid,'aal','aal2','role','authenticated')::text,true);
 update ig_private.integration_root set secret_hash=encode(extensions.digest(convert_to(k,'UTF8'),'sha256'),'hex');
 update ig_private.webhook_relay set enabled=true,campaign_delivery_enabled=true;
 update ig_private.integration_config set mode='enabled' where id='resend';
 client=public.ig_client_manage('{"action":"client_save","name":"Fixture Company","practice":"real-estate","stage":"prospect","client_type":"Developer"}');
 assert (select client_type='Developer' from public.ig_clients where id=(client->>'id')::uuid),'CRM classification was lost';
 insert into public.ig_content(kind,slug,title,practice) values('opportunity','campaign-brief-fixture','Campaign Brief Fixture','real-estate');
 insert into public.ig_public_content(id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version)
 select id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version from public.ig_content where slug='campaign-brief-fixture' returning * into source;
 insert into ig_private.email_suppressions(email,reason) values('bounced@example.org','bounce');
 insert into public.ig_consents(user_id,purpose,granted,version,practices) values(owner_uid,'email_marketing',false,'TEST','{}');
 c=public.ig_campaign_manage(jsonb_build_object('action','save','title','Selected test','subject','Fixture sale','body','Campaign draft only for verification.','practice','real-estate',
 'listing_id',source.id,'listing_version',source.version,'audience_mode','selected','recipient_names',jsonb_build_object('external@example.org','Dr. Sharma','unselected@example.org','Other'),'selected_emails',jsonb_build_array('External@example.org','external@example.org','bounced@example.org','akm@indiagully.com')));
 assert c->>'listing_slug'=source.slug and jsonb_array_length(c->'selected_emails')=3;
 assert public.ig_campaign_manage(jsonb_build_object('action','stats','id',c->>'id'))='{}'::jsonb,'A draft must have an empty delivery report';
 assert c->'recipient_names'='{"external@example.org":"Dr. Sharma"}'::jsonb,'Persist names only for selected addresses';
 pr=public.ig_campaign_manage(jsonb_build_object('action','preview','id',c->>'id'));assert (pr->>'eligible')::int=1 and (pr->>'excluded')::int=2;
 begin
  perform public.ig_campaign_manage(jsonb_build_object('action','activate','id',c->>'id','version',1,'audience_count',1,'reviewed',true,'audience_key',pr->>'audience_key'));
  raise exception 'Missing permission check';
 exception when others then if sqlerrm='Missing permission check' then raise;end if;end;
 c=public.ig_campaign_manage(jsonb_build_object('action','activate','id',c->>'id','version',1,'audience_count',1,'reviewed',true,'permission_confirmed',true,'audience_key',pr->>'audience_key'));
 assert public.ig_campaign_manage(jsonb_build_object('action','stats','id',c->>'id'))='{"queued":1}'::jsonb,'The report must count the queued recipient';
 select j into ticket from jsonb_array_elements(public.ig_campaign_runtime(k,'{"action":"claim"}')) j where j->>'recipient'='external@example.org';
 assert ticket->>'recipient_name'='Dr. Sharma' and not (ticket ? 'recipient_names'),'Only the intended recipient greeting belongs in a delivery job';
 assert ticket->>'listing_id'=source.id::text and ticket->>'listing_version'=source.version::text and ticket is not null,'External job missing its listing brief';
 frozen=public.ig_campaign_runtime(k,jsonb_build_object('action','prepare','id',ticket->>'id','lease_token',ticket->>'lease_token','payload','{"subject":"Fixture"}'::jsonb));
 assert frozen->>'subject'='Fixture';
 perform public.ig_campaign_runtime(k,jsonb_build_object('action','unsubscribe','id',ticket->>'id'));
 assert public.ig_campaign_manage(jsonb_build_object('action','stats','id',c->>'id'))='{"suppressed":1}'::jsonb,'The report must reflect the latest delivery status';
 assert not ig_private.selected_campaign_eligible('external@example.org','horeca'),'Imported address could bypass unsubscribe in another practice';
 assert not has_table_privilege('authenticated','ig_private.campaign_withdrawals','select');
end $$;
rollback;
