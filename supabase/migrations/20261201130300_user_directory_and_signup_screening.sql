-- Shared screening for the directory, the public form and direct Auth signups.
create or replace function ig_private.signup_signal(display_name text, email text)
returns text language sql immutable set search_path='' as $$
 select case
   when lower(split_part(email, '@', 2)) = any(array['mailinator.com','yopmail.com','guerrillamail.com','10minutemail.com','sharklasers.com']) then 'Disposable email domain'
   when display_name ~* '(https?://|www[.]|<a[[:space:]])' then 'Link in account name'
   when trim(display_name) ~ '^[A-Za-z]{15,}$'
     and regexp_count(trim(display_name) collate "C", '[a-z][A-Z]') >= 4 then 'Unusual mixed-case name'
 end
$$;
revoke all on function ig_private.signup_signal(text,text) from public,anon,authenticated;

create or replace function ig_private.screen_new_password_account() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is null and coalesce(new.encrypted_password,'') <> ''
    and ig_private.signup_signal(new.raw_user_meta_data->>'display_name',new.email) is not null then
   raise exception 'Check the account name and contact email before registering.' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function ig_private.screen_new_password_account() from public,anon,authenticated;
create trigger ig_screen_new_password_account before insert on auth.users
for each row execute function ig_private.screen_new_password_account();

create function ig_private.signup_check(secret text, rate_key text, display_name text, email text)
returns text language plpgsql security definer set search_path='' as $$
declare attempts integer;
begin
 if secret is null or length(secret)<40 or not exists(select 1 from ig_private.ingest_config where id and secret_hash=encode(extensions.digest(secret,'sha256'),'hex')) then
   raise exception 'Registration screening unavailable' using errcode='42501';
 end if;
 if rate_key is null or rate_key !~ '^[0-9a-f]{64}$' then raise exception 'Invalid rate key'; end if;
 insert into ig_private.rate_limits as r(key,window_start,count) values('signup:'||rate_key,now(),1)
 on conflict(key) do update set
   count=case when r.window_start<=now()-interval '15 minutes' then 1 else r.count+1 end,
   window_start=case when r.window_start<=now()-interval '15 minutes' then now() else r.window_start end
 returning count into attempts;
 delete from ig_private.rate_limits where key like 'signup:%' and window_start<now()-interval '2 days';
 if attempts>10 then return 'rate'; end if;
 return ig_private.signup_signal(display_name,email);
end $$;
create function public.ig_signup_check(secret text,rate_key text,display_name text,email text)
returns text language sql security invoker set search_path='' as $$select ig_private.signup_check(secret,rate_key,display_name,email)$$;
revoke all on function ig_private.signup_check(text,text,text,text),public.ig_signup_check(text,text,text,text) from public;
grant execute on function ig_private.signup_check(text,text,text,text),public.ig_signup_check(text,text,text,text) to anon,authenticated;

create function ig_private.user_directory(p jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not ig_private.allowed('users.manage') then raise exception 'Verified administrator required' using errcode='42501'; end if;
 with candidates as (
  select pr.*,u.email,u.email_confirmed_at,
   case when pr.roles <@ array['client','vendor'] then ig_private.signup_signal(pr.display_name,u.email) end as review_reason
  from public.ig_profiles pr join auth.users u on u.id=pr.id
  where (nullif(p->>'id','') is null or pr.id=(p->>'id')::uuid)
    and (coalesce(p->>'role','')='' or p->>'role'=any(pr.roles) or
      (p->>'role'='staff' and not pr.roles <@ array['client','vendor']))
    and (coalesce(p->>'state','')='' or pr.status=p->>'state')
    and strpos(lower(concat_ws(' ',pr.display_name,u.email,pr.company)),lower(left(coalesce(p->>'q',''),180)))>0
 ), matches as (select * from candidates where coalesce(p->>'review','')<>'flagged' or review_reason is not null),
 page as (select * from matches order by created_at desc,id limit 40 offset least(10000000,greatest(0,coalesce((p->>'offset')::int,0))))
 select jsonb_build_object('total',(select count(*) from matches),'users',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb),
  'invitations',coalesce((select jsonb_agg(to_jsonb(i)) from (select id,email,roles,accepted_by,revoked,created_at from ig_private.staff_invites where nullif(p->>'id','') is null order by created_at desc limit 250)i),'[]'::jsonb)) into result;
 return result;
end $$;
create function public.ig_user_directory(p jsonb) returns jsonb language sql stable security invoker set search_path='' as $$select ig_private.user_directory(p)$$;
revoke all on function ig_private.user_directory(jsonb),public.ig_user_directory(jsonb) from public,anon;
grant execute on function ig_private.user_directory(jsonb),public.ig_user_directory(jsonb) to authenticated;
