begin;
do $$
declare
  owner_id uuid; sid uuid; listing uuid; enquiry uuid; other_enquiry uuid; code text; item jsonb;
  key text:=repeat('x',64); number text:='919000000001';
begin
  select u.id,s.id into owner_id,sid from auth.users u join auth.sessions s on s.user_id=u.id
    where u.email='owner@example.invalid' limit 1;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'session_id',sid,'role','authenticated','aal','aal2')::text,true);
  update ig_private.integration_root set secret_hash=encode(extensions.digest(key,'sha256'),'hex');
  item:=public.ig_whatsapp_preferences(jsonb_build_object('action','save','project_updates',true,'phone',number,'practices',jsonb_build_array('real-estate')));
  code:=item->>'code';
  assert code is not null and not (item->>'verified')::boolean;
  assert public.ig_whatsapp_service(key,jsonb_build_object('action','link','sender','919000000002','code',code))='{"ok":false}';
  assert public.ig_whatsapp_service(key,jsonb_build_object('action','link','sender',number,'code',code))='{"ok":true}';
  assert public.ig_whatsapp_service(key,jsonb_build_object('action','link','sender',number,'code',code))='{"ok":false}';
  insert into public.ig_content(kind,slug,title) values('opportunity','wa-test-space','Example retail space') returning id into listing;
  insert into public.ig_public_content(id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version)
    select id,kind,slug,title,summary,body,seo_title,seo_description,public_data,version from public.ig_content where id=listing;
  item:=public.ig_whatsapp_service(key,'{"action":"claim","listings":true,"projects":false}');
  assert item->>'kind'='listing' and item->'payload'->>'slug'='wa-test-space' and item->>'phone'=number;
  perform public.ig_whatsapp_service(key,jsonb_build_object('action','finish','state','unknown','id',item->>'id'));
  assert public.ig_whatsapp_service(key,'{"action":"claim","listings":true,"projects":true}') is null;
  insert into public.ig_enquiries(name,email,practice,message) values('Example','owner@example.invalid','Real estate','private inquiry') returning id into enquiry;
  insert into public.ig_enquiries(name,email,practice,message) values('Example','other@example.invalid','Real estate','another private inquiry') returning id into other_enquiry;
  update public.ig_enquiries set status='closed' where id in (enquiry,other_enquiry);
  assert (select count(*)=1 from ig_private.whatsapp_updates where kind='enquiry');
  item:=public.ig_whatsapp_service(key,'{"action":"claim","listings":false,"projects":true}');
  assert item->'payload'=jsonb_build_array('advisory',enquiry::text,'Closed');
  assert position('private inquiry' in item::text)=0;
  assert public.ig_whatsapp_service(key,jsonb_build_object('action','stop','sender',number))='{"ok":true}';
  assert not exists(select 1 from ig_private.whatsapp_preferences where user_id=owner_id);
  assert not exists(select 1 from ig_private.whatsapp_updates where user_id=owner_id);
end $$;
rollback;
