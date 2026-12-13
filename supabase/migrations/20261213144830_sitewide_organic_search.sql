-- Apply the requested sitewide expansion only to the page count limit.
-- Keep the existing daily schedule, activation setting, evidence thresholds,
-- revision checks, expiry, rollback rules, retention policy and access grants.
do $migration$
declare
  original text := pg_get_functiondef('ig_private.run_organic_search()'::regprocedure);
  expanded text;
begin
  if strpos(original,'select greatest(0,3-count(*)) into slots')=0
     or strpos(original,'if slots>0 then')=0
     or strpos(original,'limit slots')=0
     or strpos(original,'w.impressions>=80 and w.position between 4 and 20')=0
     or strpos(original,'if active is not true then return 0; end if;')=0 then
    raise exception 'Unexpected organic cycle version';
  end if;
  expanded := replace(original,'active boolean; slots int;','active boolean;');
  expanded := replace(expanded,$cap$  select greatest(0,3-count(*)) into slots from ig_private.organic_tests where status='testing';
  if slots>0 then
$cap$,'');
  expanded := replace(expanded,'desc,t.path limit slots','desc,t.path');
  expanded := replace(expanded,$tail$    get diagnostics n=row_count;
  end if;
  return n;$tail$,$tail$    get diagnostics n=row_count;
  return n;$tail$);
  if strpos(expanded,'slots')>0 then raise exception 'Page limit still present'; end if;
  execute expanded;
end $migration$;
