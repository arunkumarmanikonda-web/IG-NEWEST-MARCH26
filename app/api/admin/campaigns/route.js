import {campaignModuleInstalled} from '../../../../lib/campaign-availability.mjs';
import {mailboxContext} from '../../../../lib/mailbox-server';
import {readJson,privateJson,errorJson,HttpError} from '../../../../lib/http.mjs';
import {campaignActivationReady} from '../../../../lib/campaign-delivery';
import {campaignBriefPath} from '../../../../lib/campaign-audience.mjs';

async function checkReleaseBrief(client,id) {
  const {data,error}=await client.from('ig_campaigns').select('listing_id,listing_version').eq('id',id).single();
  if(error) throw new HttpError('Campaign access denied.',403);
  const path=campaignBriefPath(data.listing_id,data.listing_version);
  if(!path)return;
  const response=await fetch(new URL(path,process.env.NEXT_PUBLIC_SITE_URL),{cache:'no-store',signal:AbortSignal.timeout(25000)});
  const isPDF=response.ok && response.headers.get('content-type')?.startsWith('application/pdf');
  await response.body?.cancel();
  if(!isPDF)throw new HttpError('The selected project brief is unavailable. Review the published listing and preview its PDF before release.',409);
}

export async function POST(request) {
  try {
    const p=await readJson(request,1500000);
    const c=await mailboxContext();
    if(!campaignModuleInstalled())throw new HttpError('Campaigns are awaiting release approval for this environment.',409);
    if(['activate','resume'].includes(p.action)){
      if(!await campaignActivationReady())throw new HttpError('Campaign release requires the production website, confirmed company details and marketing activation.',409);
      if(!c.profile.roles.includes('owner'))throw new HttpError('Owner approval required to release campaigns.',403);
      await checkReleaseBrief(c.client,p.id);
    }
    const {data,error}=await c.client.rpc('ig_campaign_manage',{p});
    if(error)throw new HttpError(error.message,error.code==='42501'?403:409);
    return privateJson({data});
  }catch(e){return errorJson(e);}
}
