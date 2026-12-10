import test from 'node:test';import assert from 'node:assert/strict';import {unsubscribeToken,validUnsubscribe,campaignEmail} from '../lib/campaigns.mjs';
const id='11111111-1111-4111-8111-111111111111',key='a'.repeat(64);
test('Unsubscribe token binds recipient job identity and rejects forgery',()=>{const t=unsubscribeToken(id,key);assert.equal(validUnsubscribe(id,t,key),true);assert.equal(validUnsubscribe(id,t,'b'.repeat(64)),false);assert.equal(validUnsubscribe('22222222-2222-4222-8222-222222222222',t,key),false);assert.equal(validUnsubscribe(id,'malformed',key),false);});
test('Campaign email includes visible and one-click withdrawal without tracking or preview hosts',()=>{const configs={resend:{settings:{from_name:'India Gully',from_email:'hello@indiagully.com',reply_to:'hello@indiagully.com'}},business:{settings:{legal_name:'Vivacious',registered_office:'New Delhi'}}},job={id,recipient:'opted-in@example.com',subject:'Update',body:'Requested practice update'};const m=campaignEmail(job,configs,'https://www.indiagully.com',key);assert.match(m.text,/New Delhi/);assert.match(m.text,/Unsubscribe: https:\/\/www.indiagully.com\/unsubscribe/);assert.equal(m.headers['List-Unsubscribe-Post'],'List-Unsubscribe=One-Click');assert.equal(m.to.length,1);assert.match(m.html,/Celebrating Desiness/);assert.match(m.html,/Unsubscribe from these updates/);assert.throws(()=>campaignEmail(job,configs,'https://preview.vercel.app',key));});

import {campaignModuleInstalled} from '../lib/campaign-availability.mjs';
test('Production campaign access requires an explicit module release and fails closed for malformed flags',()=>{for(const value of [undefined,'false','TRUE','yes','1'])assert.equal(campaignModuleInstalled({VERCEL_ENV:'production',CAMPAIGNS_INSTALLED:value}),false);assert.equal(campaignModuleInstalled({VERCEL_ENV:'production',CAMPAIGNS_INSTALLED:'true'}),true);assert.equal(campaignModuleInstalled({VERCEL_ENV:'preview'}),true);assert.equal(campaignModuleInstalled({VERCEL_ENV:'preview',CAMPAIGNS_INSTALLED:'false'}),false);});

import {csvRecipients,recipientEmails,campaignBriefPath} from '../lib/campaign-audience.mjs';
test('typed and CSV campaign addresses collapse duplicates across sources and reject malformed rows',()=>{
 const imported=csvRecipients('\uFEFFCompany,Email Address\r\n"Acme, Inc", One@Example.org\r\nTwo,two@example.org');
 assert.deepEqual(recipientEmails([...imported,'one@example.org']),['one@example.org','two@example.org']);
 assert.throws(()=>csvRecipients('name,phone\nOne,123'),/email column/);
 assert.throws(()=>csvRecipients('company,email\nOne,'),/valid email/);
 assert.throws(()=>recipientEmails(Array.from({length:501},(_,i)=>i+'@example.org')),/500/);
});
test('a listing email attaches the exact published brief and a general campaign carries no attachment',()=>{
 const job={id,recipient:'demo@example.org',subject:'Listing',body:'Example listing',audience_mode:'selected',listing_id:id,listing_version:7,listing_slug:'test-tower'};
 const configs={resend:{settings:{}},business:{settings:{}}};
 const msg=campaignEmail(job,configs,'https://indiagully.com',key);
 assert.deepEqual(msg.attachments,[{filename:'India-Gully-test-tower-brief.pdf',path:'https://indiagully.com'+campaignBriefPath(id,7)}]);
 assert.ok(msg.html.includes('Download the project brief'));assert.ok(msg.text.includes(msg.attachments[0].path));assert.ok(msg.text.includes('Unsubscribe:'));
 assert.equal(campaignEmail({...job,listing_id:null},configs,'https://indiagully.com',key).attachments,undefined);
});

import {campaignContactDirectory,campaignGreeting,csvCampaignRecipients,directoryGreetingNames,selectedGreetingNames} from '../lib/campaign-audience.mjs';
test('staff and CSV names override unambiguous directory matches and preserve neutral greetings',()=>{
 const directory=directoryGreetingNames([{name:'Amit',email:'CONTACT@example.org'},{name:'Suman',email:'team@example.org'},{name:'Shyam',email:'Team@example.org'}]);
 const csv=csvCampaignRecipients('email,first name\ncontact@example.org,Dr. Rao\nsecond@example.org,');
 const names=selectedGreetingNames([...csv.emails,'team@example.org'],csv.names,directory);
 assert.deepEqual(names,{'contact@example.org':'Dr. Rao','second@example.org':'','team@example.org':''});
 assert.equal(selectedGreetingNames(['contact@example.org'],{},directory)['contact@example.org'],'Amit');
 assert.equal(selectedGreetingNames(['contact@example.org'],{'contact@example.org':''},directory)['contact@example.org'],'');
 assert.throws(()=>csvCampaignRecipients('email,name\nx@example.org,First\nx@example.org,Second'),/two names/);
 assert.equal(campaignGreeting('श्री अमित'),'Dear श्री अमित,');
 for (const name of [undefined,'person@example.org','<img src=x>','Unknown','Hi\nBcc']) assert.equal(campaignGreeting(name),'Hello,');
});
test('delivery uses the recipient greeting in both formats, presents each paragraph and the brief once',()=>{
 const cfg={resend:{settings:{}},business:{settings:{}}};
 const msg=campaignEmail({id,recipient:'me@example.org',recipient_name:'Arun',subject:'The property',
   body:'Please find the brief attached.\n\nWould you like a site visit?\n\nView the property: https://indiagully.com/opportunities/example',
   listing_id:id,listing_version:1},cfg,'https://indiagully.com',key);
 assert.ok(msg.text.startsWith('Dear Arun,\n\nPlease find'));
 assert.match(msg.html,/>Dear Arun,<\/p>/);
 assert.equal(msg.html.split(msg.attachments[0].path).length,2);
 assert.equal(msg.text.split(msg.attachments[0].path).length,2);
 assert.match(msg.html,/>View the property<\/a>/);
 assert.ok(msg.html.indexOf('Warm regards,')<msg.html.indexOf('Unsubscribe from these updates'));
 assert.ok(!msg.html.includes('Or open this link'));
});

test('typing an email only uses its verified account name and an ambiguous CRM selection requires a greeting',()=>{
  const crm=[{id:'other',name:'Other Person',email:'shared@example.org',ig_clients:{name:'Retail Co'}},
    {id:'known',name:'Amit',email:'crm@example.org',ig_clients:{name:'Office Co'}}];
  const accounts=[{id:'self',name:'Arun',email:'SHARED@example.org'}];
  const choices=campaignContactDirectory(crm,accounts);
  const conflict=choices.find(c=>c.id==='other'), contact=choices.find(c=>c.id==='known');
  assert.equal(conflict.accountGreeting,'Arun');assert.equal(conflict.contactGreeting,'');assert.ok(conflict.conflictingName);
  assert.equal(contact.accountGreeting,'');assert.equal(contact.contactGreeting,'Amit');
  assert.equal(choices.find(c=>c.id==='self').contactGreeting,'Arun');
});

import {campaignLetter, campaignParagraphs} from '../lib/campaign-letter.mjs';
test('staff previews and outgoing mail share the letter and keep pasted line breaks in both formats',()=>{
  const body = '  First line.\r\nSecond line.\r\n \t\r\n\r\nA & B.\u2029Details <pending>.\n\n  ';
  assert.deepEqual(campaignParagraphs(body),['First line.\nSecond line.','A & B.','Details <pending>.']);
  const job = {id, recipient:'me@example.org', recipient_name:'Arun', subject:'Update', body, listing_id:id, listing_version:1};
  const preview = campaignLetter(job);
  const sent = campaignEmail(job,{resend:{settings:{}},business:{settings:{}}},'https://indiagully.com',key);
  assert.ok(sent.html.includes(preview.html));
  assert.match(preview.html,/First line\.<br>Second line\./);
  assert.match(preview.html,/A &amp; B\./);
  assert.match(preview.html,/Details &lt;pending&gt;\./);
  assert.ok(sent.text.startsWith('Dear Arun,\n\nFirst line.\nSecond line.\n\nA & B.\n\nDetails <pending>.\n\nWarm regards,\nTeam India Gully\n\nDownload'));
  assert.doesNotMatch(sent.text,/\n{3,}/);
});
