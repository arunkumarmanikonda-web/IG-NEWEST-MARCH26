import {createHmac} from 'node:crypto';
import {readJson,HttpError,errorJson} from '../../../lib/http.mjs';
import {channels,trafficPage} from '../../../lib/traffic.mjs';
import {anonymousServerClient} from '../../../lib/runtime-config';

export async function POST(request) {
  const empty=()=>new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
  const headers=request.headers;
  if(process.env.VERCEL_ENV!=='production' || !['indiagully.com','www.indiagully.com'].includes(headers.get('host')) ||
    headers.get('sec-gpc')==='1' || headers.get('dnt')==='1' || /bot\b|crawler|spider|headless|IndiaGullyApp\//i.test(headers.get('user-agent') || ''))return empty();
  try {
    const p=await readJson(request,640);
    if(p.consent!==true || trafficPage(p.page,true)!==p.page || !p.page || !channels.includes(p.channel) ||
      !['view','phone','email','whatsapp','contact'].includes(p.event) || typeof p.entry!=='boolean' || (p.entry && p.event!=='view'))throw new HttpError('Invalid measurement.');
    const secret=process.env.ENQUIRY_INGEST_SECRET;
    if(!secret)throw new HttpError('Measurement unavailable.',503);
    const day=new Date().toISOString().slice(0,10);
    const rateKey=createHmac('sha256',secret).update('traffic:'+day+'|'+(headers.get('x-vercel-forwarded-for')||'unknown')).digest('hex');
    const {error}=await anonymousServerClient().rpc('ig_record_traffic',{secret,p:{page:p.page,channel:p.channel,event:p.event,entry:p.entry,rate_key:rateKey}});
    if(error)throw new HttpError('Measurement unavailable.',503);
    return empty();
  } catch(error){return errorJson(error);}
}
