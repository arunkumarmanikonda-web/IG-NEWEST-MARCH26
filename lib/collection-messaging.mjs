import {collectionMoney, safeCollectionUrl} from './collection-links.mjs';
import {smsInput, sendServiceSms} from './creative-sms.mjs';

export function paymentDestination(channel, value) {
  const digits = String(value ?? '').replace(/[ ()-]/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return '+91' + digits;
  if (/^\+91[6-9]\d{9}$/.test(digits)) return digits;
  if (channel === 'whatsapp' && !digits.startsWith('+91') && /^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  throw new Error(channel === 'sms' ? 'Enter one Indian mobile number.' : 'Enter one mobile number with its country code.');
}

export function prepareCollectionMessage(channel, config, row, input) {
  if (!['whatsapp','sms'].includes(channel) || config?.mode !== 'enabled' || !config.secrets?.api_key)
    throw new Error('Configure this payment channel in super-user settings before sending.');
  if (row.mode !== 'live' || row.status !== 'active' || row.amount_paid !== 0 || !(Date.parse(row.expires_at) > Date.now()))
    throw new Error('Only an active, unpaid live collection can be shared.');
  const phone = paymentDestination(channel, input.phone);
  if (input.confirmed !== true || !input.permission?.trim() || input.permission.trim().length < 12 || input.permission.length > 300)
    throw new Error('Confirm the client number and record their permission for this channel.');
  const fields = {name: row.customer_name, amount: collectionMoney(row.amount_paise), reference: row.reference, link: safeCollectionUrl(row.short_url)};
  const order = config.settings.variable_order.split(',').map(k=>k.trim());
  if (!order.includes('link') || order.some(k=>!Object.hasOwn(fields,k))) throw new Error('Check the configured payment template variables.');
  const variables = order.map(k=>fields[k]);
  if (channel === 'sms') {
    const sms = {phone, variables, service_confirmed:true, consent_reference:input.permission};
    smsInput(sms,config);
    return {phone, send:(id, fetcher)=>sendServiceSms(config,sms,id,fetcher)};
  }
  const body = {apiKey:config.secrets.api_key, campaignName:config.settings.campaign_name, destination:phone, userName:row.customer_name, templateParams:variables, source:'India Gully Collections'};
  return {phone, async send(id, fetcher=fetch) {
    const response = await fetcher('https://backend.aisensy.com/campaign/t1/api/v2',{method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000)});
    if(response.status>=400&&response.status<500&&response.status!==408) throw Object.assign(new Error('Payment campaign rejected.'),{rejected:true});
    const receipt=await response.json();
    if (!response.ok || receipt.success===false || receipt.error || receipt.errorCode || !['success','submitted','accepted'].includes(String(receipt.status??receipt.message??'').toLowerCase()) && String(receipt.success)!=='true')
      throw new Error('AiSensy acceptance could not be confirmed.');
    return {provider_id: typeof receipt.submitted_message_id==='string'?receipt.submitted_message_id.slice(0,150):null};
  }};
}
