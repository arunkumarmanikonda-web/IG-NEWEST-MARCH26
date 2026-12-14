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
