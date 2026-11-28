import {contentPath} from './content-routes.mjs';
import {listingLifecycle} from './listing-lifecycle.mjs';
import {sendAiSensyCampaign} from './aisensy-campaign.mjs';

const practices = {opportunity:'real estate',retail_space:'retail leasing',retail_requirement:'retail leasing',product:'HORECA'};

export function listingParameters(row) {
  if (!Object.hasOwn(practices,row?.kind) || !row.title?.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) return null;
  if (!listingLifecycle(row).isAvailable) return null;
  const title = row.title.replace(/\s+/g,' ').trim();
  return [practices[row.kind], title, 'https://www.indiagully.com' + contentPath(row)];
}

export async function deliverProjectWhatsApp({rpc, apiKey, projectCampaign, listingCampaign, fetcher}) {
  if (!apiKey || (!projectCampaign && !listingCampaign)) return;
  for (let i=0;i<12;i++) {
    const job = await rpc({action:'claim',listings:Boolean(listingCampaign),projects:Boolean(projectCampaign)});
    if (!job) return;
    if (job.skip) continue;
    const listing = job.kind === 'listing';
    const params = listing ? listingParameters(job.payload) : job.payload;
    let state = 'skipped';
    if (Array.isArray(params) && params.length === 3 && params.every(x=>typeof x==='string' && x.trim())) {
      const body = {apiKey,campaignName:listing ? listingCampaign : projectCampaign,destination:'+'+job.phone,
        userName:'India Gully client',templateParams:params,source:'India Gully client workspace'};
      try { await sendAiSensyCampaign(body,fetcher); state='accepted'; }
      catch (err) { state=err.rejected ? 'rejected' : 'unknown'; }
    }
    await rpc({action:'finish',id:job.id,state});
  }
}
