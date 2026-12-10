-- A published title may be shortened after a campaign was drafted. Bind only a
-- single exact listing link when its published summary is still present in the draft.
with candidates as (
 select c.id campaign_id,l.id,l.slug,l.version,count(*) over (partition by c.id) matches
 from public.ig_campaigns c join public.ig_content source on source.practice=c.practice
 join public.ig_public_content l on l.id=source.id
 where c.status='draft' and c.listing_id is null and length(l.summary)>0 and strpos(c.body,l.summary)>0
 and ('https://indiagully.com'||case l.kind when 'opportunity' then '/opportunities/' when 'product' then '/horeca/products/' when 'project' then '/our-work/' end||l.slug)
 =any(regexp_split_to_array(c.body,'[[:space:]]+'))
)
update public.ig_campaigns c set listing_id=m.id,listing_version=m.version,listing_slug=m.slug,version=c.version+1,updated_at=now()
from candidates m where m.matches=1 and c.id=m.campaign_id and c.status='draft' and c.listing_id is null;
