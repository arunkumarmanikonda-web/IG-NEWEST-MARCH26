-- Use the dashboard's existing permission check without calculating its counters.
create function public.ig_require_staff_workspace() returns void
language plpgsql stable security invoker set search_path = '' as $$
begin
  if ig_private.allowed('admin.read') is not true then
    raise exception 'Staff access and MFA required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.ig_require_staff_workspace() from public, anon;
grant execute on function public.ig_require_staff_workspace() to authenticated, service_role;
