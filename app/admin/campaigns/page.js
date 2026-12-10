import {campaignModuleInstalled} from '../../../lib/campaign-availability.mjs';
import {accountContext} from '../../../lib/supabase/server';
import {campaignActivationReady} from '../../../lib/campaign-delivery';
import {campaignDrafts} from '../../../lib/search-marketing.mjs';
import {campaignKinds,campaignContactDirectory} from '../../../lib/campaign-audience.mjs';
import {practiceUpdate} from '../../../lib/practice-updates.mjs';
import {readRegister} from '../../../lib/registers.mjs';
import Campaigns from './workspace';

export default async function Page() {
  const {client,profile,user}=await accountContext();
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
  const accountsForGreetings=[...accounts.data];
  if(user?.email_confirmed_at && !accountsForGreetings.some(a=>a.id===user.id)) {
    accountsForGreetings.push({id:user.id,name:profile?.display_name,email:user.email,company:'Your staff account',client_type:'Staff'});
  }
  const directory=campaignContactDirectory(contacts.data,accountsForGreetings);
  return <Campaigns campaigns={campaigns.data} updates={updates} contacts={directory} enabled={enabled} canSend={profile?.roles?.includes('owner')===true} searchDrafts={campaignDrafts}/>;
}
