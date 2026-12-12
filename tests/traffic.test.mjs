import test from 'node:test';
import assert from 'node:assert/strict';
import {trafficPage,trafficChannel,visitSource,contactAction,periodChange} from '../lib/traffic.mjs';
import {completeTotal,searchStats,dayOffset} from '../lib/traffic-report.mjs';

test('public route buckets exclude private records, queries and unbounded detail paths',()=>{
  for(const invalid of ['/admin','/account/data-rooms/secret','/gullu/app','/api/test','/login','/search?q=name','/insights/a/b','/insights/words%20here'])assert.equal(trafficPage(invalid),null);
  assert.equal(trafficPage('/insights/market-update'),'/insights/market-update');
  assert.equal(trafficPage('/opportunities/asset-a'),'/opportunities');
  assert.equal(trafficPage('/retail-leasing/spaces/tower'),'/retail-leasing');
  assert.equal(trafficPage('/'),'/');
});
test('record broad channels only; paid clicks take precedence over search referrers',()=>{
  assert.equal(trafficChannel('?gclid=private','https://www.google.co.in'),'Paid search');
  assert.equal(trafficChannel('','https://www.google.co.in/search?q=private'),'Organic search');
  assert.equal(trafficChannel('','https://google.com.example.org/'),'Referral');
  assert.equal(trafficChannel('','https://indiagully.com/account'),'Direct / unknown');
  assert.equal(trafficChannel('?utm_medium=email',''),'Email');
  assert.deepEqual(visitSource({channel:'Email',at:1},'Direct / unknown',1000),{channel:'Email',at:1000,entry:false});
  assert.equal(visitSource({channel:'Email',at:1},'Referral',1800001).entry,true);
  assert.equal(contactAction('https://wa.aisensy.com/abc','https://indiagully.com'),'whatsapp');
  assert.equal(contactAction('https://outside.example/contact','https://indiagully.com'),null);
});
test('traffic comparison uses equally covered periods; zero and unknown remain distinct',()=>{
  const rows=[{clicks:1,impressions:10,position:2},{clicks:0,impressions:30,position:10}];
  assert.deepEqual(searchStats(rows,2),{clicks:1,impressions:40,ctr:2.5,position:8});
  assert.equal(searchStats(rows,7).clicks,null);
  assert.equal(completeTotal([{views:null},{views:2}],'views',2),null);
  assert.equal(completeTotal([{views:0}],'views',1),0);
  assert.equal(periodChange(15,23),'-35%');
  assert.equal(dayOffset('2026-12-01',-1),'2026-11-30');
});
