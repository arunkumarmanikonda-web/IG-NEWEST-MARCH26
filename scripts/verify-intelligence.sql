begin;
-- Transaction-local fixture. The Node integration test exercises the image
-- decoder and print proof. Here we test transport, identity and atomic release.
create function public.ig_test_illustrated(k text, initial jsonb, a jsonb) returns jsonb language plpgsql as $$
declare job jsonb; files jsonb='[]'; pixels bytea; idx int;
begin
 if initial?'assignment' then
   a=a||jsonb_build_object('practice',initial#>>'{assignment,practice}','industry',initial#>>'{assignment,industry}');
   a=jsonb_set(a,'{verification,industry}',initial#>'{assignment,industry}');
 end if;
 a=jsonb_set(a,'{verification,kind}',initial->'purpose');
 a=jsonb_set(a,'{sections}','[{},{},{},{},{}]'::jsonb);
 perform public.ig_perspective_worker(k,initial||jsonb_build_object('action','queue_art','article',a));
 job=public.ig_perspective_worker(k,'{"action":"claim","queue_version":1}');
 job=jsonb_build_object('run_id',job->'run_id','lease',job->'lease');
 perform public.ig_perspective_worker(k,job||'{"action":"plan_art","plan":{"scenes":["a","b","c","d"]}}'::jsonb);
 for idx in 0..3 loop
  pixels=decode('ffd8ff','hex')||convert_to(repeat((initial->>'run_id')||idx::text,140),'UTF8');
  perform public.ig_perspective_worker(k,job||jsonb_build_object('action','begin_frame','slot',idx));
  perform public.ig_perspective_worker(k,job||jsonb_build_object('action','save_frame','slot',idx,'jpeg',encode(pixels,'base64')));
  files=files||jsonb_build_array(jsonb_build_object('sha',encode(sha256(pixels),'hex'),
    'section',(array[-1,0,2,4])[idx+1],'alt','Fixture view','caption','Fixture caption'));
 end loop;
 return public.ig_perspective_worker(k,job||jsonb_build_object('action','publish','review','approved','print',jsonb_build_object('sha',repeat('a',64),'size',8000),'artwork',jsonb_build_object('version',1,'frames',files)));
end $$;
grant execute on function public.ig_test_illustrated(text,jsonb,jsonb) to anon;
do $$
declare secret text=repeat('q',64); claim jsonb; a jsonb; t jsonb; ack jsonb; x text;
begin
 update ig_private.integration_root set secret_hash=encode(extensions.digest(secret,'sha256'),'hex');
 if public.ig_gullu_admit(secret,jsonb_build_object('visitor_hash',repeat('1',64))) is not true then raise exception 'Chat admission failed';end if;
 t=jsonb_build_object('session_id',gen_random_uuid(),'turn_id',gen_random_uuid(),'question','Tell me about hotel feasibility.','answer','Explore the hospitality practice.','sources','[]'::jsonb,'practice_interest','Hospitality','consent',true);
 begin perform public.ig_gullu_record(secret,t||'{"consent":false}'); raise exception 'Saved without consent'; exception when others then if sqlerrm='Saved without consent' then raise;end if;end;
 perform public.ig_gullu_record(secret,t);
 t=t||'{"follow_up":true,"contact_email":"qa@example.invalid","contact_name":"QA Visitor"}'::jsonb;
 ack=public.ig_gullu_record(secret,t);
 if ack is distinct from public.ig_gullu_record(secret,t) or (select count(*) from public.ig_outbox where enquiry_id=(ack->>'enquiry_id')::uuid)<>3 then raise exception 'Lead delivery deduplication failed';end if;
 claim=public.ig_perspective_worker(secret,'{"action":"claim","queue_version":1}');
 if claim->>'run_id' is null or claim->>'purpose' is distinct from 'feature' or claim->>'lease' is null then raise exception 'Research lease failed';end if;
 perform public.ig_perspective_worker(secret,claim||'{"action":"hold","error":"Insufficient evidence","diagnostics":{"stage":"independent verification","verificationReport":"HOLD: source date conflicts"}}');
 if (select diagnostics#>>'{verificationReport}' from ig_private.perspective_runs where id=(claim->>'run_id')::uuid) is distinct from 'HOLD: source date conflicts' then raise exception 'Held review record lost';end if;
 if (select count(*) from public.ig_public_content where public_data->>'engine'='perspectives')<>0 then raise exception 'Held report published';end if;
 update ig_private.perspective_runs set finished_at=now()-interval '2 minutes' where id=(claim->>'run_id')::uuid;
 update ig_private.intelligence_settings set next_at=now();
 claim=public.ig_perspective_worker(secret,'{"action":"claim","queue_version":1}');
 a=jsonb_build_object('title','Test Perspective','summary','Verified fixture','body',repeat('Verified fixture ',20),'sources','[{},{}]'::jsonb,
  'sections','[{},{}]'::jsonb,'practice','Real estate','verification','{"report":"VERIFIED in a fixture"}'::jsonb);
 x=public.ig_test_illustrated(secret,claim,a)->>'slug';
 if not exists(select 1 from public.ig_public_content where slug=x and kind='article') or public.ig_perspective_worker(secret,claim||jsonb_build_object('action','publish','article',a)) is not null then raise exception 'Publication or idempotency failed';end if;
end $$;
-- Exercise the real PostgREST caller role through transaction-end constraint checks.
update ig_private.intelligence_settings set next_at=now();
set local role anon;
do $$
declare claim jsonb; a jsonb;
begin
 claim=public.ig_perspective_worker(repeat('q',64),'{"action":"claim","queue_version":1}');
 a=jsonb_build_object('title','Anonymous transport verified fixture','summary','Verified fixture',
  'body',repeat('Verified fixture ',20),'sources','[{},{}]'::jsonb,'sections','[{},{}]'::jsonb,
  'practice','Real estate','verification','{"report":"VERIFIED in a fixture"}'::jsonb);
 perform public.ig_test_illustrated(repeat('q',64),claim,a);
end $$;
set constraints all immediate;
reset role;
do $$ begin
 assert not has_table_privilege('anon','public.ig_content','SELECT'),'Public content table read widened';
 assert exists(select 1 from public.ig_public_content where title='Anonymous transport verified fixture'),'Verified RPC did not publish';
end $$;
rollback;
