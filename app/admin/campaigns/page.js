import {campaignModuleInstalled} from '../../../lib/campaign-availability.mjs';
import {accountContext} from '../../../lib/supabase/server';
import {campaignActivationReady} from '../../../lib/campaign-delivery';
import {campaignDrafts} from '../../../lib/search-marketing.mjs';
import {campaignKinds} from '../../../lib/campaign-audience.mjs';
import {practiceUpdate} from '../../../lib/practice-updates.mjs';
import {readRegister} from '../../../lib/registers.mjs';
import Campaigns from './workspace';

export default async function Page() {
  const {client,profile}=await accountContext();
  if (!campaignModuleInstalled()) return <section className="workspace-card"><h2>Campaigns await release approval</h2></section>;
  const [campaigns,listings,contacts,accounts,enabled]=await Promise.all([
    readRegister(()=>client.from('ig_campaigns').select('*'),'created_at'),
    readRegister(()=>client.from('ig_public_content')
      .select('id,kind,title,summary,slug,version,published_at,ig_content!inner(practice),listing_status:public_data->>listing_status,listing_archived:public_data->listing_archived,reference:public_data->>reference,availability:public_data->>availability,city:public_data->>city,asset_class:public_data->>asset_class,transaction_type:public_data->>transaction_type,area:public_data->>area,area_unit:public_data->>area_unit')
      .in('kind',campaignKinds),'published_at'),
    readRegister(()=>client.from('ig_client_contacts').select('id,name,email,ig_clients!inner(name,practice,stage,client_type)').eq('active',true).neq('ig_clients.stage','archived')),
    readRegister(()=>client.rpc('ig_campaign_accounts')),
    campaignActivationReady(),
  ]);
  if ([campaigns,listings,contacts,accounts].some(r=>r.error)) return <section className="workspace-card"><h2>Campaign workspace unavailable</h2><p>The campaign or client register could not be loaded. Reload the workspace or check your practice access.</p></section>;
  const updates=listings.data.map(r=>practiceUpdate({...r,practice:r.ig_content.practice,public_data:r})).filter(Boolean);
  const crmEmails=new Set(contacts.data.map(c=>c.email));
  const directory=[...contacts.data,...accounts.data.filter(c=>!crmEmails.has(c.email)).map(c=>({...c,ig_clients:{name:c.company||'Registered client',client_type:'Registered client'}}))].sort((a,b)=>(a.name||a.email).localeCompare(b.name||b.email));
  return <Campaigns campaigns={campaigns.data} updates={updates} contacts={directory} enabled={enabled} canSend={profile?.roles?.includes('owner')===true} searchDrafts={campaignDrafts}/>;
}
