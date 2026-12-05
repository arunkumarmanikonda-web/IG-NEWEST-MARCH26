-- A freshly loaded staff page can renew a reservation for the same pending file.
create or replace function public.ig_room_manage(p jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare f jsonb;
begin
  if p->>'action' = 'upload_prepare' and p->>'resume_id' is not null then
    f := ig_private.room_authorize(jsonb_build_object('action','upload','id',p->>'resume_id'));
    if f->>'status' is distinct from 'pending'
       or (f->>'created_by')::uuid is distinct from auth.uid()
       or (f->>'room_id')::uuid is distinct from (p->>'room_id')::uuid
       or f->>'name' is distinct from trim(p->>'name')
       or f->>'folder' is distinct from trim(coalesce(p->>'folder',''))
       or f->>'mime' is distinct from p->>'mime'
       or (f->>'bytes')::bigint is distinct from (p->>'bytes')::bigint
       or (f->>'preview_for')::uuid is distinct from (p->>'preview_for')::uuid
       or (f->>'download_enabled')::boolean is distinct from coalesce((p->>'download_enabled')::boolean,false)
       or not exists (select 1 from public.ig_data_rooms where id=(f->>'room_id')::uuid and active)
    then raise exception 'The pending upload no longer matches this file.' using errcode='42501'; end if;
    return f;
  end if;
  return ig_private.room_manage(p);
end $$;
