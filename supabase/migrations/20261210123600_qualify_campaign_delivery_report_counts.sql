-- Qualify the grouped count so PL/pgSQL cannot resolve it as the local audience count.
do $migration$
declare
  definition text := pg_get_functiondef('ig_private.campaign_manage(jsonb)'::regprocedure);
  old_expression constant text := 'jsonb_object_agg(status,n) from(select status,count(*) n from ig_private.campaign_deliveries where campaign_id=c.id group by status)t';
  new_expression constant text := 'jsonb_object_agg(t.status,t.delivery_count) from(select job.status,count(*) as delivery_count from ig_private.campaign_deliveries job where job.campaign_id=c.id group by job.status)t';
begin
  if position(old_expression in definition)>0 then
    execute replace(definition,old_expression,new_expression);
  elsif position(new_expression in definition)=0 then
    raise exception 'Unexpected campaign report definition';
  end if;
end
$migration$;
