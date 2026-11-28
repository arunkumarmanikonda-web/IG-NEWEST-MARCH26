import {businessDefaults} from './business.mjs';
export const integrationSpecs = Object.freeze({
  business: {title:'Company & statutory identity', modes:['active'], defaults:businessDefaults, secrets:[]},
  google_mail: {title:'Google Workspace mail', modes:['disabled','enabled'], defaults:{client_id:''}, secrets:['client_secret']},
  resend: {title:'Resend transactional email', modes:['disabled','enabled'], defaults:{from_email:'hello@indiagully.com',from_name:'India Gully',reply_to:'hello@indiagully.com',internal_recipients:['akm@indiagully.com','pavan@indiagully.com','amit.jhingan@indiagully.com'],domain_verified:false},secrets:['api_key','webhook_secret']},
  razorpay: {title:'Razorpay payments', modes:['disabled','test','live'], defaults:{key_id:'',merchant_verified:false,max_payment_paise:100000000},secrets:['key_secret','webhook_secret','previous_webhook_secret']},
  fast2sms: {title:'Fast2SMS approved service messages', modes:['disabled','enabled'],defaults:{sender_id:'',entity_id:'',template_id:'',message_id:'',template_text:'',dlt_approved:false,daily_request_limit:20},secrets:['api_key']},
  aisensy: {title:'AiSensy · WhatsApp payment links', modes:['disabled','enabled'], defaults:{campaign_name:'',variable_order:'amount,reference,link',daily_request_limit:20}, secrets:['api_key']},
  collection_sms: {title:'Fast2SMS · payment links', modes:['disabled','enabled'], defaults:{sender_id:'',entity_id:'',template_id:'',message_id:'',template_text:'',variable_order:'amount,reference,link',dlt_approved:false,daily_request_limit:20}, secrets:['api_key']},
  openai: {title:'OpenAI editorial assistance', modes:['disabled','enabled'],defaults:{model:'gpt-4.1-mini',perspectives_model:'gpt-6.2-astra',max_output_tokens:3000,daily_request_limit:20},secrets:['api_key']},
  runway: {title:'Runway creative studio', modes:['disabled','enabled'],defaults:{image_model:'gen4_image',video_model:'gen4.5',daily_request_limit:10,daily_credit_limit:120,video_enabled:false},secrets:['api_key']},
});
const email = x => typeof x==='string' && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x) && x.length<=254;
export function validateIntegration(id, mode, input, secrets={}) {
  const spec=integrationSpecs[id];
  if(!spec || !spec.modes.includes(mode)) throw new Error('Unsupported integration or mode');
  if(!input || typeof input!=='object' || Array.isArray(input)) throw new Error('Settings must be an object');
  if(Object.keys(input).some(k=>!Object.hasOwn(spec.defaults,k))) throw new Error('Unsupported settings field');
  if(Object.keys(secrets).some(k=>!spec.secrets.includes(k))) throw new Error('Unsupported credential');
  const s={...spec.defaults,...input};
  for(const [k,v] of Object.entries(s)) {
    if(typeof v!==typeof spec.defaults[k] || (typeof v==='string' && (v.length>2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)))) throw new Error('Invalid '+k);
  }
  for(const v of Object.values(secrets)) if(typeof v!=='string'||v.length>5000||/[\r\n\x00]/.test(v)) throw new Error('Invalid credential');
  if(id==='business') {
    if(!/^\+91[6-9]\d{9}$/.test(s.grievance_phone)) throw new Error('Check the grievance officer contact number');
    if(s.legal_name.length<12||!/^\w{21}$/.test(s.cin)||!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s.gstin)||!email(s.email)||!email(s.grievance_email)||!/^\+91[6-9]\d{9}$/.test(s.phone)) throw new Error('Check the legal name, CIN, GSTIN, email and Indian contact number');
    if(s.statutory_details_confirmed && (s.registered_office.length<20||s.grievance_name.length<3||s.grievance_designation.length<3)) throw new Error('Confirm the full registered office and appointed grievance officer before marking these details complete');
  }
  if(id==='google_mail') {
    if ((s.client_id || mode==='enabled') && !/^\d+(?:-[A-Za-z0-9_-]+)?\.apps\.googleusercontent\.com$/.test(s.client_id)) throw new Error('Enter the Client ID from your Google web application.');
    if ((secrets.client_secret || mode==='enabled') && !/^\S{12,5000}$/.test(secrets.client_secret || '')) throw new Error('Enter the Client secret issued for this Google web application.');
  }
  if(id==='resend') {
    if(!email(s.from_email)||!email(s.reply_to)||!Array.isArray(s.internal_recipients)||s.internal_recipients.length<1||s.internal_recipients.length>10||s.internal_recipients.some(x=>!email(x))||/[\r\n<>]/.test(s.from_name)) throw new Error('Check sender, reply-to and internal recipient addresses');
    if(mode==='enabled'&&(!s.domain_verified||!secrets.api_key||!secrets.webhook_secret)) throw new Error('Verified sender domain, API key and webhook signing secret are required');
  }
  if(id==='razorpay') {
    if(!Number.isSafeInteger(s.max_payment_paise)||s.max_payment_paise<100||s.max_payment_paise>1000000000) throw new Error('Set a valid payment limit in paise');
    if(mode!=='disabled' && (!new RegExp('^rzp_'+mode+'_[a-zA-Z0-9]+$').test(s.key_id)||!secrets.key_secret||!secrets.webhook_secret)) throw new Error('Matching test/live Razorpay keys and webhook secret are required');
    if(mode==='live'&&!s.merchant_verified) throw new Error('Razorpay merchant activation must be complete');
  }
  if(['aisensy','collection_sms'].includes(id)){
    const fields=s.variable_order.split(',').map(k=>k.trim());
    if(!fields.includes('link')||fields.some(k=>!['name','amount','reference','link'].includes(k))||fields.length>8)throw new Error('Enter template variables in provider order using name, amount, reference and link. Include link in the message body.');
    if(!Number.isInteger(s.daily_request_limit)||s.daily_request_limit<1||s.daily_request_limit>100)throw new Error('Choose a daily send limit between 1 and 100.');
    if(mode==='enabled'&&id==='aisensy'&&(!s.campaign_name.trim()||!secrets.api_key))throw new Error('Enter the live AiSensy API campaign name and its project API key.');
    if(mode==='enabled'&&id==='collection_sms'&&(s.template_text.match(/\{#var#\}/g)||[]).length!==fields.length)throw new Error('Match variable order to the placeholders in the approved payment SMS.');
  }
  if(['fast2sms','collection_sms'].includes(id)&&mode==='enabled') {
    if(!s.dlt_approved||!/^[A-Za-z]{3,6}$/.test(s.sender_id)||!/^\d{10,25}$/.test(s.entity_id)||!/^\d{10,25}$/.test(s.template_id)||!/^\d{1,20}$/.test(s.message_id)||s.template_text.length<10||!secrets.api_key) throw new Error('DLT-approved entity, sender, template, Fast2SMS Message ID and API key are required');
  }
  if(id==='fast2sms'&&(!Number.isInteger(s.daily_request_limit)||s.daily_request_limit<1||s.daily_request_limit>100))throw new Error('Set a daily SMS limit between 1 and 100');
  if(id==='runway'&&(s.image_model!=='gen4_image'||s.video_model!=='gen4.5'||!Number.isInteger(s.daily_request_limit)||s.daily_request_limit<1||s.daily_request_limit>50||!Number.isInteger(s.daily_credit_limit)||s.daily_credit_limit<5||s.daily_credit_limit>1200||(mode==='enabled'&&!secrets.api_key)))throw new Error('Use the supported Runway models, 1–50 daily requests, 5–1,200 daily credits and a developer API key');
  if(id==='openai' && (!/^[a-zA-Z0-9._:-]{1,100}$/.test(s.model)||!Number.isInteger(s.max_output_tokens)||s.max_output_tokens<100||s.max_output_tokens>8000||(mode==='enabled'&&!secrets.api_key))) throw new Error('Check the model, token limit and API key');
  if(id==='openai'&&(!Number.isInteger(s.daily_request_limit)||s.daily_request_limit<1||s.daily_request_limit>100))throw new Error('Set a daily AI request limit between 1 and 100');
  if(id==='openai'&&!/^[a-zA-Z0-9._:-]{1,100}$/.test(s.perspectives_model))throw new Error('Choose a valid Perspectives research model');
  return s;
}
