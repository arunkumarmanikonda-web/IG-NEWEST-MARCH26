-- Existing CMS publication and withdrawal remain authoritative. A correction to an
-- issued article must not reset its first issue date or reopen a retired edition.
create table ig_private.perspective_issues (
  content_id uuid primary key,
  issued_at timestamptz not null,
  retired_at timestamptz
);
alter table ig_private.perspective_issues enable row level security;
revoke all on ig_private.perspective_issues from public, anon, authenticated;
create index perspective_current_order on ig_private.perspective_issues(issued_at desc,content_id) where retired_at is null;

create function ig_private.retire_perspectives() returns void language plpgsql
security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('ig.perspectives.archive',0));
  insert into ig_private.perspective_issues(content_id,issued_at)
    select id,published_at from public.ig_public_content where kind='article'
    on conflict(content_id) do nothing;
  update ig_private.perspective_issues set retired_at=statement_timestamp()
  where content_id in (
    select i.content_id from ig_private.perspective_issues i
    join public.ig_public_content c on i.content_id=c.id and c.kind='article'
    where i.retired_at is null order by i.issued_at desc,i.content_id offset 3
  );
end $$;
revoke all on function ig_private.retire_perspectives() from public,anon,authenticated;

create function ig_private.note_perspective_release() returns trigger language plpgsql
security definer set search_path='' as $$
begin
  perform ig_private.retire_perspectives();
  return new;
end $$;
revoke all on function ig_private.note_perspective_release() from public,anon,authenticated;
create trigger note_perspective_release after insert or update on public.ig_public_content
for each row when (new.kind='article') execute function ig_private.note_perspective_release();
select ig_private.retire_perspectives();

create function ig_private.perspective_is_public(article_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from ig_private.perspective_issues i
    where i.content_id=article_id and i.retired_at is null and i.issued_at<=now())
$$;
revoke all on function ig_private.perspective_is_public(uuid) from public;
grant execute on function ig_private.perspective_is_public(uuid) to anon,authenticated;

-- Apply the same verified identity, active profile, registration consent and
-- staff verification checks used at the portal. No client-provided role flags.
create function ig_private.perspective_member() returns boolean language plpgsql
stable security definer set search_path='' as $$
declare account public.ig_profiles; state jsonb;
begin
  if auth.uid() is null or ig_private.valid_identity() is not true then return false; end if;
  select * into account from public.ig_profiles where id=auth.uid();
  if not found or account.status is distinct from 'active' or account.must_change_password is true then return false; end if;
  state:=ig_private.signin_status();
  return coalesce((state->>'accepted')::boolean,false)
    and (coalesce((state->>'verified')::boolean,false)
      or (not coalesce((state->>'pending_invitation')::boolean,false)
        and not coalesce(account.roles && array['owner','administrator','publisher','editor','property_manager','procurement_manager','marketing_manager','sales','auditor']::text[],false)));
end $$;
revoke all on function ig_private.perspective_member() from public;
grant execute on function ig_private.perspective_member() to authenticated;

create policy perspective_current_only on public.ig_public_content as restrictive
for select to anon using (kind<>'article' or (published_at<=now() and ig_private.perspective_is_public(id)));
create policy perspective_member_archive on public.ig_public_content as restrictive
for select to authenticated using (
  kind<>'article' or (published_at<=now() and
    (ig_private.perspective_is_public(id) or (select ig_private.perspective_member())))
);

-- The internal worker retains its full rotation history. The signed server
-- can distinguish a withdrawn article from a login-required permalink.
create function ig_private.perspective_index(secret text,p jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if ig_private.integration_server(secret) is not true then raise exception 'Server required' using errcode='42501'; end if;
  if p->>'action'='coverage' then
    return (select coalesce(jsonb_agg(jsonb_build_object('sector',c.public_data->>'sector','published_at',i.issued_at)),'[]'::jsonb)
      from public.ig_public_content c join ig_private.perspective_issues i on i.content_id=c.id
      where kind='article' and c.published_at<=now());
  elsif p->>'action'='archived' then
    return to_jsonb(exists(select from public.ig_public_content c join ig_private.perspective_issues i on i.content_id=c.id
      where c.kind='article' and c.slug=p->>'slug' and c.published_at<=now() and i.retired_at is not null));
  end if;
  raise exception 'Unknown index request';
end $$;
revoke all on function ig_private.perspective_index(text,jsonb) from public,authenticated;
grant execute on function ig_private.perspective_index(text,jsonb) to anon;
create function public.ig_perspective_index(secret text,p jsonb) returns jsonb language sql
stable security invoker set search_path='' as $$ select ig_private.perspective_index(secret,p) $$;
revoke all on function public.ig_perspective_index(text,jsonb) from public,authenticated;
grant execute on function public.ig_perspective_index(text,jsonb) to anon;

-- Definer-run SEO jobs cannot assume the caller's article visibility. Keep
-- the deployed inventory and its dependencies intact, filtering only articles.
do $$
declare existing text;
begin
  existing:=rtrim(pg_get_viewdef('ig_private.organic_inventory'::regclass),E' ;\n\r\t');
  execute 'create or replace view ig_private.organic_inventory with (security_invoker=true) as
    select inventory.* from ('||existing||') inventory where inventory.kind<>''article''
    or exists(select from public.ig_public_content c where c.kind=''article''
      and inventory.path=''/insights/''||c.slug and ig_private.perspective_is_public(c.id))';
end $$;
notify pgrst, 'reload schema';
