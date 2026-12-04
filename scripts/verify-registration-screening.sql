begin;
do $$
declare directory jsonb; staff_jwt text; buyer_jwt text; signup_key text:=repeat('s',64); denied boolean:=false;
begin
 assert ig_private.signup_signal('Álvaro de Souza','alvaro@example.org') is null;
 assert ig_private.signup_signal('శ్రీనివాస్','one@example.org') is null;
 assert ig_private.signup_signal('McAllister','two@example.org') is null;
 assert ig_private.signup_signal('KwAxQmHbPnMzTrXm','box@example.org')='Unusual mixed-case name';
 assert ig_private.signup_signal('Alice','box@mailinator.com')='Disposable email domain';
 begin
   insert into auth.users(email,encrypted_password,raw_user_meta_data) values('fixture@example.invalid','fixture',jsonb_build_object('display_name','KwAxQmHbPnMzTrXm'));
 exception when check_violation then denied:=true;
 end;
 assert denied,'Suspicious direct password registration accepted';
 insert into ig_private.ingest_config(id,secret_hash) values(true,encode(extensions.digest(signup_key,'sha256'),'hex'))
 on conflict(id) do update set secret_hash=excluded.secret_hash;
 for i in 1..10 loop
   assert public.ig_signup_check(signup_key,repeat('a',64),'Asha Rao','asha@example.org') is null;
 end loop;
 assert public.ig_signup_check(signup_key,repeat('a',64),'Asha Rao','asha@example.org')='rate';
 assert public.ig_signup_check(signup_key,repeat('b',64),'Asha Rao','asha@example.org') is null;
 select jsonb_build_object('sub',u.id,'session_id',s.id,'role','authenticated','aal','aal2')::text into strict staff_jwt
 from auth.users u join auth.sessions s on s.user_id=u.id where u.email='owner@example.invalid' limit 1;
 select jsonb_build_object('sub',u.id,'session_id',s.id,'role','authenticated','aal','aal1')::text into strict buyer_jwt
 from auth.users u join auth.sessions s on s.user_id=u.id where u.email='buyer@example.invalid' limit 1;
 perform set_config('request.jwt.claims',staff_jwt,true);
 perform public.ig_require_staff_workspace();
 directory:=public.ig_user_directory('{"role":"staff","q":"owner@example.invalid"}');
 assert (directory->>'total')::int=1;
 assert (public.ig_user_directory(jsonb_build_object('id',directory #>> '{users,0,id}')) #>> '{users,0,email}')='owner@example.invalid';
 insert into auth.users(email,email_confirmed_at,raw_user_meta_data) values('review-signal@example.invalid',now(),jsonb_build_object('display_name','KwAxQmHbPnMzTrXm'));
 directory:=public.ig_user_directory('{"role":"client","review":"flagged","q":"review-signal"}');
 assert (directory->>'total')::int=1 and directory #>> '{users,0,status}'='active';
 perform set_config('request.jwt.claims',buyer_jwt,true);
 denied:=false;
 begin perform public.ig_user_directory('{}'); exception when insufficient_privilege then denied:=true; end;
 assert denied,'Client could open administrative directory';
 denied:=false;
 begin perform public.ig_require_staff_workspace(); exception when insufficient_privilege then denied:=true; end;
 assert denied,'Client could enter staff workspace';
end $$;
rollback;
