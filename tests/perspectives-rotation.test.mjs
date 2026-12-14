import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceDefaults} from '../lib/site-defaults/practices.mjs';
import {practiceCoverage,researchOrder} from '../lib/perspectives-rotation.mjs';

const archive=[
  {sector:'Hospitality & Project Delivery',published_at:'2026-11-30T03:32Z'},
  {sector:'HOSPITALITY & PROJECTS',published_at:'2026-11-12T22:00Z'},
  {sector:'Transaction Advisory',published_at:'2026-11-18T09:22Z'},
  {sector:'HORECA PROCUREMENT',published_at:'2026-11-12T22:00Z'},
  {sector:'TRANSACTION ADVISORY',published_at:'2026-11-12T22:00Z'},
];
test('first priority follows the live practice list and published archive, including legacy labels',()=>{
  const coverage=practiceCoverage(practiceDefaults,archive);
  assert.deepEqual(coverage.map(r=>r.slug),['real-estate','debt-special-situations','retail-leasing','entertainment','horeca','transaction-advisory','hospitality']);
  assert.deepEqual(coverage.map(r=>r.count),[0,0,0,0,1,2,2]);
  assert.equal(coverage.at(-1).last,archive[0].published_at);
  assert.equal(researchOrder(coverage,'').length,6);
  assert.equal(researchOrder(coverage,' ')[0],practiceDefaults[0].title);
  assert.deepEqual(researchOrder(coverage,'Owner topic'),researchOrder(coverage));
  assert.ok(!researchOrder(coverage).includes('Hospitality & Project Delivery'));
});
test('successive publications rotate over the full directory and held attempts leave coverage unchanged',()=>{
  const rows=archive.slice(), cycle=[];
  for (let i=0;i<14;i++) {
    const lead=researchOrder(practiceCoverage(practiceDefaults,rows))[0];
    assert.equal(researchOrder(practiceCoverage(practiceDefaults,rows))[0],lead);
    cycle.push(lead);
    rows.push({public_data:{sector:lead},published_at:new Date(Date.UTC(2026,11,14+i*7)).toISOString()});
  }
  assert.equal(new Set(cycle.slice(0,7)).size,7);
  assert.deepEqual(cycle.slice(0,7),cycle.slice(7));
});
test('a new live practice joins automatically and a single practice can still be covered',()=>{
  const next={title:'New practice',slug:'new-practice'};
  const prior=practiceDefaults.map(p=>({sector:p.title,published_at:'2026-11-12T09:00Z'}));
  const live=practiceCoverage([...practiceDefaults,next],[...prior,{sector:'New practice',published_at:'invalid'}]);
  assert.deepEqual(researchOrder(live),[next.title]);
  assert.deepEqual(researchOrder(practiceCoverage([next],[{sector:next.title,published_at:'2026-12-02T09:00Z'}])),[next.title]);
  assert.deepEqual(practiceCoverage([],prior),[]);
});
