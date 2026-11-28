import 'server-only';
import {runtimeConfigs} from './runtime-config';
import {HttpError} from './http.mjs';
import {prepareCollectionMessage} from './collection-messaging.mjs';

export async function shareCollection(client, input) {
  const {id, channel, request_id, permission} = input;
  const rpc = async p => {
    const {data,error}=await client.rpc('ig_collection_message',{secret:process.env.INTEGRATION_MASTER_KEY,p:{id,...p}});
    if(error) throw new HttpError(error.code==='42501'?'Collection permission required.':error.message,error.code==='42501'?403:409);
    return data;
  };
  if(input.action==='message_history') return rpc({operation:'history'});
  if(process.env.VERCEL_ENV!=='production' || process.env.NEXT_PUBLIC_SUPABASE_URL==='https://ehcqhoxiwmydipwfujuf.supabase.co')
    throw new HttpError('Payment messages can only be sent from the production website.',403);
  if(!['whatsapp','sms'].includes(channel) || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(request_id??'')) throw new HttpError('Invalid payment message request.');
  const {data:row,error}=await client.from('ig_collection_links').select('id,mode,status,amount_paid,amount_paise,reference,customer_name,short_url,expires_at').eq('id',id).maybeSingle();
  if(error||!row) throw new HttpError('Collection permission required.',403);
  const provider=channel==='sms'?'collection_sms':'aisensy';
  const config=(await runtimeConfigs(provider))[provider];
  let message;
  try {message=prepareCollectionMessage(channel,config,row,input);} catch(e){throw new HttpError(e.message);}
  const identity={channel,request_id,phone:message.phone};
  const claim=await rpc({...identity,operation:'claim',permission,version:config.version});
  if(!claim.claimed) return claim;
  let receipt;
  try {receipt=await message.send(request_id);}
  catch(e){
    const state=e.rejected?'rejected':'unknown';
    await rpc({...identity,operation:'finish',state});
    return {state};
  }
  return rpc({...identity,operation:'finish',state:'accepted',provider_id:receipt.provider_id});
}
