import test from 'node:test';
import assert from 'node:assert/strict';
import {deliverProjectWhatsApp,listingParameters} from '../lib/project-whatsapp.mjs';
test('only a currently published, eligible listing supplies the alert fields',()=>{
  for (const [kind,path] of [['opportunity','opportunities'],['retail_space','retail-leasing/spaces'],['retail_requirement','retail-leasing/requirements'],['product','horeca/products']]) {
    const row={kind,slug:'test',title:'Published title'};
    assert.equal(listingParameters(row)[2],'https://www.indiagully.com/'+path+'/test');
    assert.equal(listingParameters({...row,public_data:{listing_status:'sold'}}),null);
    assert.equal(listingParameters({...row,slug:'//outside.example'}),null);
  }
});
test('the outbound service records an uncertain send and never resends it in the same claim',async()=>{
  let sends=0;const receipts=[];
  await deliverProjectWhatsApp({apiKey:'dummy',projectCampaign:'project-status',rpc:async p=>{
    if(p.action==='finish'){receipts.push(p);return;}
    if(!sends)return {id:1,phone:'919000000001',kind:'enquiry',payload:['advisory','demo','Closed']};
  },fetcher:async(url,opts)=>{
    sends++;
    assert.equal(JSON.parse(opts.body).destination,'+919000000001');
    assert.equal(JSON.parse(opts.body).campaignName,'project-status');
    throw Error('Response lost');
  }});
  assert.deepEqual(receipts,[{action:'finish',id:1,state:'unknown'}]);
  assert.equal(sends,1);
});
