import {campaignLetter} from './campaign-letter.mjs';
import {escapeEmail} from './email-brand.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
export function unsubscribeToken(id,key){if(!/^[a-f0-9-]{36}$/.test(id||'')||!key)throw new Error('Invalid unsubscribe configuration');return createHmac('sha256',key).update('ig-unsubscribe:v1:'+id).digest('hex');}
export function validUnsubscribe(id,token,key){if(!/^[a-f0-9-]{36}$/.test(id||'')||!/^[a-f0-9]{64}$/.test(token||'')||!key)return false;return timingSafeEqual(Buffer.from(token),Buffer.from(unsubscribeToken(id,key)));}

export function campaignEmail(job, configs, origin, key) {
  const site = new URL(origin);
  if (site.protocol !== 'https:' || !['indiagully.com','www.indiagully.com'].includes(site.hostname) || site.pathname !== '/') throw new Error('Production domain required');
  const query = new URLSearchParams({id:job.id,token:unsubscribeToken(job.id,key)});
  const unsubscribe = site.origin+'/unsubscribe?'+query;
  const oneClick = site.origin+'/api/unsubscribe?'+query;
  const preferences = site.origin+'/account/preferences';
  const {html:letter, text:letterText, brief, preheader} = campaignLetter(job, site.origin);
  const sender = configs.resend.settings;
  const business = configs.business.settings;
  const reason = job.audience_mode === 'selected' ? 'India Gully selected you for this update.' : 'You receive this because you opted into updates for this practice.';
  const company = [business.legal_name || 'Vivacious Entertainment and Hospitality Private Limited', business.registered_office].filter(Boolean);
  const text = [letterText, [...company,reason].join('\n'), 'Unsubscribe: '+unsubscribe+'\nManage preferences: '+preferences].join('\n\n');
  const linkStyle = 'color:#444;text-decoration:underline';
  const footer = '<table role="presentation" width="100%" align="center" border="0" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:collapse"><tr><td style="padding:12px 20px;border-top:1px solid #ddd;text-align:left;font:normal 12px/18px Arial,Helvetica,sans-serif;color:#555">'+company.map(escapeEmail).join('<br>')+'<br>'+reason+'<br><a style="'+linkStyle+'" href="'+escapeEmail(unsubscribe)+'">Unsubscribe from these updates</a> · <a style="'+linkStyle+'" href="'+escapeEmail(preferences)+'">Manage preferences</a></td></tr></table>';
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f3f3ef"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all">'+escapeEmail(preheader)+'</div><table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:8px"><!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->'+letter+footer+'<!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>';
  return {from:sender.from_name+' <'+sender.from_email+'>', reply_to:sender.reply_to, to:[job.recipient], subject:job.subject, text, html,
    ...(brief ? {attachments:[{path:brief,filename:'India-Gully-'+(String(job.listing_slug||'project').replace(/[^a-z0-9-]/gi,'').slice(0,100)||'project')+'-brief.pdf'}]} : {}),
    headers:{'List-Unsubscribe':'<'+oneClick+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}};
}
