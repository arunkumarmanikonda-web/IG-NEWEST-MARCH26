import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
const sql=await readFile(new URL('../supabase/migrations/20261213174140_perspective_artwork.sql',import.meta.url),'utf8');
const fixture=async db=>{
  await db.exec(`
    create role anon;create role authenticated;
    create schema ig_private;
    create function ig_private.integration_server(text) returns boolean language sql as $$select $1='test'$$;
    create table ig_private.intelligence_settings(id boolean primary key default true,enabled boolean default true,cadence_days integer default 7,
      preferred_topic text,next_at timestamptz default now(),attempts int default 0);
    insert into ig_private.intelligence_settings default values;
    create table ig_private.perspective_runs(id uuid primary key default gen_random_uuid(),status text,started_at timestamptz default now(),finished_at timestamptz,
      title text,error text,verification jsonb,candidates jsonb,selection_reason text,content_id uuid,diagnostics jsonb);
    create table ig_private.gullu_turns(practice_interest text,session_id uuid,created_at timestamptz);
    create table ig_content(id uuid primary key default gen_random_uuid(),kind text,slug text,title text,summary text,body text,seo_title text,
      seo_description text,public_data jsonb,status text,published_version int,version int default 1);
    create table ig_content_revisions(content_id uuid,version int,snapshot jsonb);
    create table ig_public_content(id uuid primary key,kind text,slug text,title text,summary text,body text,seo_title text,
      seo_description text,public_data jsonb,version int,published_at timestamptz default now());
    create table ig_audit(action text,entity_id text,detail jsonb);`);
  await db.exec(sql);
  await db.exec(await readFile('supabase/migrations/20261214102723_journal_reserve.sql','utf8'));
  await db.exec(await readFile('supabase/migrations/20261214110046_journal_backoff.sql','utf8'));
  const tr=await readFile('scripts/verify-intelligence.sql','utf8');
  await db.exec(tr.slice(tr.indexOf('create function'),tr.indexOf('do $$')));
  await db.exec('set role anon');
  return async(_name,p)=> (await db.query("select public.ig_perspective_worker('test',$1::jsonb) x",[JSON.stringify(p)])).rows[0].x;
};
test('private reserve, due release, duplicate suppression and refill',async()=>{
 const db=new PGlite();
 try{
   const rpc=await fixture(db);
   const call=p=>rpc(null,p);
   const claim=()=>call({action:'claim',queue_version:1});
   const admin=async q=>{await db.exec('reset role'); const result=await db.query(q);await db.exec('set role anon');return result.rows};
   const ready=async(job,name)=> (await db.query("select public.ig_test_illustrated('test',$1::jsonb,$2::jsonb) as r",[JSON.stringify(job),JSON.stringify({title:name,summary:'A summary',practice:'Hospitality',body:name.repeat(20),sources:[{},{}],verification:{report:'VERIFIED\nApproved.'}})])).rows[0].r;
   await assert.rejects(db.query("select * from ig_private.perspective_queue"),/permission denied/);
   await admin("update ig_private.intelligence_settings set next_at=now()+interval '4 days'");
   for (const n of [1,2,3]){
     const job=await claim();
     assert.equal(job.purpose,'reserve');
     assert.deepEqual(await ready(job,'Test reserve issue '+n),{ready:true});
   }
   assert.equal(await claim(),null);
   assert.equal((await admin("select * from ig_public_content")).length,0);
   assert.equal((await admin("select * from ig_private.perspective_runs where status='ready'")).length,3);
   await admin("update ig_private.intelligence_settings set next_at=now()-interval '1 minute'");
   const release=await claim();
   assert.match(release.slug,/test-reserve-issue/);
   assert.equal((await admin('select ig_private.release_perspective() as next'))[0].next,null);
   assert.equal((await admin('select * from ig_public_content')).length,1);
   assert.equal((await admin("select * from ig_private.perspective_runs where status='ready'")).length,2);
   const replacement=await claim();
   assert.equal(replacement.purpose,'reserve');
   assert.deepEqual(await ready(replacement,'Replacement feature'),{ready:true});
   assert.equal(await claim(),null);
   await admin("update ig_private.intelligence_settings set next_at=now()+interval '1 day'");
   const lead=await claim();
   assert.equal(lead.purpose,'feature');
   assert.equal(await claim(),null);
   assert.deepEqual(await ready(lead,'Lead for the next date'),{ready:true});
   await admin("update ig_private.intelligence_settings set next_at=now()-interval '1 minute'");
   await admin("update ig_private.perspective_queue set due=(select next_at from ig_private.intelligence_settings) where slot=0");
   assert.match((await claim()).slug,/lead-for-the-next/);
   assert.equal((await admin("select * from ig_private.perspective_runs where status='ready'")).length,3);
 }finally{await db.close()}
});

test('independent release clock skips expired stock, held leads and drafts, and respects a pause',async()=>{
 const db=new PGlite();
 try {
  const rpc=await fixture(db);
  const claim=()=>rpc(null,{action:'claim',queue_version:1});
  await db.exec(`reset role;
    create function ig_private.allowed(text) returns boolean language sql as $$select true$$;
    create function ig_private.scope_allowed(text,text) returns boolean language sql as $$select true$$;
    create table ig_private.gullu_reports(period_start date,recipient text,status text);
    alter table ig_private.gullu_turns add column question text,add column answer text, add column follow_up boolean,add column enquiry_id uuid;
    alter table ig_audit add column actor_id uuid;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;`);
  await db.exec(await readFile('supabase/migrations/20261214104309_journal_readiness.sql','utf8'));
  const desk=async()=> (await db.query("select public.ig_intelligence_admin('{}') as d")).rows[0].d.inventory;
  await db.exec("update ig_private.intelligence_settings set next_at=now()+interval '4 days'");
  for(const n of [1,2]){
    const job=await claim();
    await db.query("select public.ig_test_illustrated('test',$1::jsonb,$2::jsonb)",[JSON.stringify(job),JSON.stringify({title:'Standby number '+n,summary:'A summary',practice:'Hospitality',body:('Edition '+n).repeat(25),sources:[{},{}],verification:{report:'VERIFIED\nApproved.'}})]);
  }
  const before=await desk();
  assert.equal(before.items.filter(i=>i.ready&&i.pdf&&i.images===4).length,2);
  assert.ok(!JSON.stringify(before).includes('VERIFIED'));
  await db.exec("update ig_private.perspective_queue set valid_until=now()-interval '1 hour' where slot=1;update ig_private.intelligence_settings set next_at=now(),enabled=false");
  const release=async()=> (await db.query('select ig_private.release_perspective() as r')).rows[0].r;
  assert.equal(await release(),null);
  await db.exec('update ig_private.intelligence_settings set enabled=true');
  assert.match((await release()).slug,/standby-number-2/);
  assert.equal(await release(),null);
  assert.equal((await desk()).last.reserve,true);
  assert.equal((await db.query('select count(*)::int as n from ig_private.perspective_frames')).rows[0].n,4);
  await db.exec('create or replace function ig_private.allowed(text) returns boolean language sql as $$select false$$');
  await assert.rejects(desk(),/Publication administration required/);
 }finally{await db.close()}
});

test('throttling saves a live checkpoint, returns declined image attempts and preserves the release clock',async()=>{
 const db=new PGlite();
 try {
  const rpc=await fixture(db);
  const call=p=>rpc(null,p);
  const claim=()=>call({action:'claim',queue_version:1});
  const lane=await claim();
  const save=(j,action,p={})=>call({action,run_id:j.run_id,lease:j.lease,...p});
  await save(lane,'checkpoint',{checkpoint:{draft:{title:'Pending review'}}});
  const recheck=await claim();
  await save(recheck,'backoff',{reason:'rate',seconds:0});
  assert.equal(await claim(),null);
  const resume=async()=>{
    await db.exec("reset role;update ig_private.perspective_queue set retry_after=now()-interval '1 second';set role anon");
    return claim();
  };
  const returned=await resume();
  assert.equal(returned.checkpoint.draft.title,'Pending review');
  assert.notEqual(returned.lease,recheck.lease);
  await save(returned,'queue_art',{article:{title:'Test edition',body:'Demo body '.repeat(20),sections:[{},{},{},{},{}],sources:[{},{}],practice:'Hospitality',verification:{report:'VERIFIED\nSource records reviewed',kind:'feature'}}});
  const job=await claim();
  await save(job,'plan_art',{plan:{scenes:['Cover','Opening','Inside','Closing']}});
  for(const slot of [0,1])await save(job,'begin_frame',{slot});
  await save(job,'backoff',{reason:'quota',seconds:10,declined:[0,0]});
  assert.equal(await claim(),null);
  await assert.rejects(save(job,'backoff',{reason:'rate'}),/lease expired/);
  const restored=await resume();
  assert.equal(restored.run_id,job.run_id);
  assert.deepEqual(restored.attempts,[0,1,0,0]);
 }finally{await db.close()}
});

const applyRotation=async db=>{
 await db.exec('reset role');
 await db.exec(await readFile('supabase/migrations/20261214154323_perspective_practice_industry_rotation.sql','utf8'));
 await db.exec('set role anon');
};
const adminSQL=async(db,q)=>{
 await db.exec('reset role');try{return (await db.query(q)).rows}finally{await db.exec('set role anon')}
};
const illustrate=async(db,job,title,practice='Hospitality')=>(await db.query(
 "select public.ig_test_illustrated('test',$1::jsonb,$2::jsonb) x",
 [JSON.stringify(job),JSON.stringify({title,summary:'Editorial fixture',practice,body:title.repeat(22),sources:[{},{}],verification:{report:'VERIFIED\nReview fixture'}})]
)).rows[0].x;

test('existing debt special and three approved reserves migrate without changing their proofs or release date',async()=>{
 const db=new PGlite();
 try{
  const rpc=await fixture(db);
  const claim=()=>rpc(null,{action:'claim',queue_version:1});
  await db.exec(`reset role;
   insert into ig_public_content(id,kind,slug,title,public_data) values(gen_random_uuid(),'article','gem-invoice-treds-payroll-working-capital','Debt special','{"sector":"Debt & Special Situations","industry":"Industrial manufacturing"}');
   insert into ig_private.perspective_runs(status,content_id,finished_at) select 'published',id,now() from ig_public_content;
   update ig_private.intelligence_settings set next_at=now()+interval '6 days'; set role anon;`);
  for(const p of ['Entertainment & Destinations','Real Estate Listings & Advisory','Retail & Leasing']){
    await illustrate(db,await claim(),'Edition about '+p,p);
  }
  const checks='select q.run_id,q.proof,q.valid_until,q.manifest,i.next_at from ig_private.perspective_queue q cross join ig_private.intelligence_settings i order by slot';
  const before=await adminSQL(db,checks);
  await applyRotation(db);
  assert.deepEqual(await adminSQL(db,checks),before);
  assert.equal(await claim(),null);
  const plan=await adminSQL(db,'select * from ig_private.perspective_plan() where is_current order by priority');
  assert.equal(plan.length,7);assert.equal(plan[0].completed,true);
  assert.equal(plan[1].industry_name,'Visitor attractions');
  await adminSQL(db,"update ig_private.intelligence_settings set next_at=now(),preferred_topic='More hotels'");
  assert.ok((await claim()).slug.includes('entertainment'));
  const fill=await claim();
  assert.equal(fill.assignment.practice,'Hospitality & Project Delivery');
  assert.equal((await adminSQL(db,"select count(*) n from ig_private.perspective_runs where status='ready'"))[0].n,2);
 }finally{await db.close()}
});

test('twenty-one releases cover each practice and industry once per round despite held attempts and topic hints',async()=>{
 const db=new PGlite();
 try{
  const rpc=await fixture(db);await applyRotation(db);
  const claim=()=>rpc(null,{action:'claim',queue_version:1});
  await assert.rejects(db.query('select * from ig_private.perspective_plan()'),/permission denied/);
  await adminSQL(db,"update ig_private.intelligence_settings set preferred_topic='Hotel management contracts'");
  const first=await claim();
  const wrong={industry:'Hotels and lodging',practice:first.assignment.practice,verification:{industry:'Hotels and lodging'}};
  await assert.rejects(rpc(null,{action:'queue_art',run_id:first.run_id,lease:first.lease,article:wrong}),/outside assigned/);
  await rpc(null,{action:'hold',run_id:first.run_id,lease:first.lease,error:'Missing evidence'});
  await adminSQL(db,"update ig_private.perspective_runs set finished_at=now()-interval '10 minutes'");
  for(let n=0;n<21;n++){
    await db.exec("reset role;update ig_private.intelligence_settings set next_at=now();update ig_private.perspective_runs set started_at=now()-interval '48 hours';set role anon;");
    const job=await claim();
    assert.equal(job.assignment.round,1+Math.floor(n/7));
    if(!n)assert.deepEqual(job.assignment,first.assignment);
    const outcome=await illustrate(db,job,'Cohort story '+n);
    assert.ok(outcome.slug);
    assert.equal((await adminSQL(db,'select ig_private.release_perspective() result'))[0].result,null);
  }
  const grouped=await adminSQL(db,"select count(*) total,count(distinct public_data->>'sector') practices,count(distinct public_data->>'industry') industries from ig_public_content group by public_data->>'rotationRound'");
  assert.equal(grouped.length,3);
  assert.ok(grouped.every(x=>x.total===7&&x.practices===7&&x.industries===7));
 }finally{await db.close()}
});

test('lead and backup alternate through two cycles without draining the three different reserves',async()=>{
 const db=new PGlite();
 try {
  const rpc=await fixture(db);await applyRotation(db);
  const claim=()=>rpc(null,{action:'claim',queue_version:1});
  await adminSQL(db,"update ig_private.intelligence_settings set next_at=now()+interval '6 days'");
  for(let i=0;i<3;i++)await illustrate(db,await claim(),'Standby number '+i);
  for(let i=0;i<14;i++){
    await db.exec(`reset role;
      update ig_private.perspective_runs set started_at=now()-interval '48 hours',finished_at=case when status='held' then now()-interval '46 hours' else finished_at end;
      update ig_private.intelligence_settings set next_at=now()+interval '1 day';
      set role anon;`);
    const lead=await claim();
    assert.equal(lead.purpose,'feature');
    const reserve=await adminSQL(db,"select rotation_round,practice,industry from ig_private.perspective_queue where slot>0 and ready_at is not null");
    assert.equal(new Set(reserve.map(row=>row.practice)).size,3);
    assert.equal(new Set(reserve.map(row=>row.industry)).size,3);
    assert.ok(reserve.some(row=>row.rotation_round===lead.assignment.round&&row.industry===lead.assignment.industry));
    if(i%2===0)await illustrate(db,lead,'Weekly feature '+i);
    await db.exec(`reset role;
      update ig_private.intelligence_settings set next_at=now();
      update ig_private.perspective_queue set due=(select next_at from ig_private.intelligence_settings) where slot=0;
      set role anon;`);
    const result=await claim();
    assert.equal(result.stage,'released');
    assert.match(result.slug,i%2===0?/weekly-feature/:/standby-number/);
    assert.equal((await adminSQL(db,"select count(*) n from ig_private.perspective_queue where ready_at is not null"))[0].n,2);
    // A retired standby observes the normal hold cooldown. Model the next worker tick.
    if(i%2===0)assert.equal(await claim(),null);
    await adminSQL(db,"update ig_private.perspective_runs set finished_at=now()-interval '5 minutes' where status='held'");
    const next=await claim();
    assert.equal(next.purpose,'reserve');
    await illustrate(db,next,'Standby number '+(i+3));
    assert.equal(await claim(),null);
  }
  const cycles=await adminSQL(db,"select count(*) total,count(distinct public_data->>'sector') practices,count(distinct public_data->>'industry') industries from ig_public_content group by public_data->>'rotationRound'");
  assert.equal(cycles.length,2);
  assert.ok(cycles.every(row=>row.total===7&&row.practices===7&&row.industries===7));
 }finally{await db.close()}
});
