import 'server-only';
import {integrationRpc,runtimeConfigs} from './runtime-config';
import {deliverProjectWhatsApp} from './project-whatsapp.mjs';

export async function dispatchProjectWhatsApp() {
  const projectCampaign = process.env.AISENSY_PROJECT_CAMPAIGN;
  const listingCampaign = process.env.AISENSY_LISTING_CAMPAIGN;
  if (process.env.VERCEL_ENV!=='production' || process.env.NEXT_PUBLIC_SUPABASE_URL!=='https://szmsvxbqtakzbfpvgeth.supabase.co' || (!projectCampaign && !listingCampaign)) return;
  const {aisensy} = await runtimeConfigs('aisensy');
  await deliverProjectWhatsApp({apiKey:aisensy?.secrets?.api_key,projectCampaign,listingCampaign,
    rpc:p=>integrationRpc('ig_whatsapp_service',p)});
}
