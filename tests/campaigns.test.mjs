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
