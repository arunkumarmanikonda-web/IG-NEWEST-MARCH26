import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCollectionMessage,paymentDestination} from '../lib/collection-messaging.mjs';
import {validateIntegration,integrationSpecs} from '../lib/integration-spec.mjs';
const row={mode:'live',status:'active',amount_paid:0,amount_paise:50123,short_url:'https://rzp.io/i/test',customer_name:'Sample buyer',reference:'IG-COL-fixture',expires_at:new Date(Date.now()+86400000).toISOString()};
const config={mode:'enabled',settings:{...integrationSpecs.aisensy.defaults,campaign_name:'payment request'},secrets:{api_key:'fixture'}};
const input={confirmed:true,permission:'Written consent on invoice',phone:'9000000001'};
test('one confirmed recipient receives only server-derived payment fields', async()=>{
  const msg=prepareCollectionMessage('whatsapp',config,row,{...input,amount:'1',link:'https://example.invalid'});
  assert.equal(msg.phone,'+919000000001');
  const receipt=await msg.send('fixture',async(url,req)=>{
    const body=JSON.parse(req.body);
    assert.equal(new URL(url).hostname,'backend.aisensy.com');
    assert.equal(body.destination,msg.phone);
    assert.deepEqual(body.templateParams,['₹501.23',row.reference,row.short_url]);
    return Response.json({success:'true',submitted_message_id:'accepted-id'});
  });
  assert.equal(receipt.provider_id,'accepted-id');
});
test('template and eligibility are checked before a provider call',()=>{
  for(const change of [{status:'paid'},{expires_at:'2000-01-01'},{mode:'test'},{amount_paid:1},{short_url:'https://example.com/pay'}])
    assert.throws(()=>prepareCollectionMessage('whatsapp',config,{...row,...change},input));
  assert.throws(()=>prepareCollectionMessage('whatsapp',config,row,{...input,confirmed:false}));
  assert.throws(()=>paymentDestination('sms','9000000001,9000000002'));
  assert.throws(()=>paymentDestination('sms','+441234567890'));
  assert.throws(()=>validateIntegration('aisensy','enabled',{...config.settings,variable_order:'name,amount'},config.secrets));
});
test('Fast2SMS submits the stored link in the registered template order',async()=>{
  const settings={...integrationSpecs.collection_sms.defaults,dlt_approved:true,message_id:'123',sender_id:'IGULLY',entity_id:'12345678901',template_id:'23456789101',template_text:'Pay {#var#} at {#var#} for {#var#}.',variable_order:'amount,link,reference'};
  validateIntegration('collection_sms','enabled',settings,config.secrets);
  const msg=prepareCollectionMessage('sms',{...config,settings},row,input);
  const receipt=await msg.send('sample',async(url,req)=>{
    assert.equal(new URL(url).host,'www.fast2sms.com');
    const body=JSON.parse(req.body);assert.equal(body.route,'dlt');assert.equal(body.numbers,input.phone);
    assert.equal(body.variables_values,'₹501.23|'+row.short_url+'|'+row.reference);
    return Response.json({return:true,request_id:'accepted-id'});
  });
  assert.equal(receipt.provider_id,'accepted-id');
});
