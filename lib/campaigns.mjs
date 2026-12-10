import {campaignBriefPath,campaignGreeting} from './campaign-audience.mjs';
import {brandedEmail} from './email-brand.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
export function unsubscribeToken(id,key){if(!/^[a-f0-9-]{36}$/.test(id||'')||!key)throw new Error('Invalid unsubscribe configuration');return createHmac('sha256',key).update('ig-unsubscribe:v1:'+id).digest('hex');}
export function validUnsubscribe(id,token,key){if(!/^[a-f0-9-]{36}$/.test(id||'')||!/^[a-f0-9]{64}$/.test(token||'')||!key)return false;return timingSafeEqual(Buffer.from(token),Buffer.from(unsubscribeToken(id,key)));}
export function campaignEmail(job,configs,origin,key){const u=new URL(origin);if(u.protocol!=='https:'||!['indiagully.com','www.indiagully.com'].includes(u.hostname)||u.pathname!=='/')throw new Error('Production domain required');const q=new URLSearchParams({id:job.id,token:unsubscribeToken(job.id,key)}),link=u.origin+'/unsubscribe?'+q,oneClick=u.origin+'/api/unsubscribe?'+q,c=configs.resend.settings,b=configs.business.settings;
 const path=campaignBriefPath(job.listing_id,job.listing_version);
 const brief=path ? new URL(path,u.origin).href : null;
 const paragraphs = job.body.split(/\n\s*\n/).filter(Boolean);
 const listingLink = /^View the (property|product|project|retail space|brand requirement): (https:\/\/indiagully\.com\/[a-z0-9/-]+)$/.exec(paragraphs.at(-1)||'');
 const resource = listingLink && {label:'View the '+listingLink[1],url:listingLink[2]};
 if(resource) paragraphs.pop();
 const message = brandedEmail({
   title:job.subject, preheader:paragraphs[0]?.slice(0,150), greeting:campaignGreeting(job.recipient_name), paragraphs,
   action:brief?{label:'Download the project brief',url:brief}:undefined, resource,
   footer:[b.registered_office,job.audience_mode==='selected'?'India Gully selected you for this update.':'You receive this because you opted into updates for this practice.'].filter(Boolean),
   footerLinks:[{label:'Unsubscribe from these updates',textLabel:'Unsubscribe',url:link},{label:'Manage preferences',url:u.origin+'/account/preferences'}],
   legalName:b.legal_name
 });
 return {from:c.from_name+' <'+c.from_email+'>',reply_to:c.reply_to,to:[job.recipient],subject:job.subject,...message,
   ...(brief?{attachments:[{path:brief,filename:'India-Gully-'+(String(job.listing_slug||'project').replace(/[^a-z0-9-]/gi,'').slice(0,100)||'project')+'-brief.pdf'}]}:{}),
   headers:{'List-Unsubscribe':'<'+oneClick+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}};
}
