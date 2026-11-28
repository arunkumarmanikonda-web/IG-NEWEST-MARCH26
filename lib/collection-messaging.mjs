import {sendAiSensyCampaign} from './aisensy-campaign.mjs';
import {collectionMoney, safeCollectionUrl} from './collection-links.mjs';
import {smsInput, sendServiceSms} from './creative-sms.mjs';

import {paymentDestination} from './whatsapp-number.mjs';
export {paymentDestination} from './whatsapp-number.mjs';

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
  return {phone, send:(_id, fetcher)=>sendAiSensyCampaign(body,fetcher)};
}
