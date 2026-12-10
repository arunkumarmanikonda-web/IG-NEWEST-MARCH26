import {createClient} from '@supabase/supabase-js';
import {campaignBriefPath,campaignKinds} from '../../../../../lib/campaign-audience.mjs';
import {listingLifecycle} from '../../../../../lib/listing-lifecycle.mjs';
import {refineLegacyProperty} from '../../../../../lib/property-editorial.mjs';
import {createTeaserPDF} from '../../../../../lib/teaser-pdf.mjs';
import {businessDetails} from '../../../../../lib/runtime-config';
import {siteConfig} from '../../../../../lib/seo.mjs';

export const dynamic = 'force-dynamic';
export async function GET(request,{params}) {
  const {id} = await params;
  const version = Number(new URL(request.url).searchParams.get('v'));
  if (!campaignBriefPath(id,version)) return new Response('Invalid brief.',{status:404});
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
  const {data,error} = await client.from('ig_public_content').select('*').eq('id',id).eq('version',version).in('kind',campaignKinds).maybeSingle();
  if (error) return new Response('The brief is temporarily unavailable.',{status:503});
  if (!data || (data.kind === 'opportunity' && !listingLifecycle(data).isAvailable)) return new Response('This listing revision is no longer available.',{status:404});
  const pdf = await createTeaserPDF(refineLegacyProperty(data),await businessDetails(),{origin:siteConfig().origin});
  return new Response(pdf.bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="India-Gully-'+data.slug+'.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
