import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import sharp from 'sharp';
import {advanceArtwork} from '../lib/perspective-artwork.mjs';
import {journalFrames} from '../lib/journal-art.mjs';
import {readJournalFiles,checkedFiles,imageHash} from '../lib/journal-files.mjs';
import {presentEdition} from '../lib/perspective-editions.mjs';
import {createJournalPDF} from '../lib/journal-pdf.mjs';
import {detailSchema} from '../lib/organic-search.mjs';
import {airports} from '../lib/journal/airports.mjs';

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
  await db.exec('set role anon');
  return async(_name,p)=> (await db.query("select public.ig_perspective_worker('test',$1::jsonb) x",[JSON.stringify(p)])).rows[0].x;
};
const sourceIndexes=[1];
const comparison={title:'What to request',note:'Check the records.',rows:['Prototype','Delivery','Assembly'].map(v=>({situation:v,record:v+' record',decision:'Check '+v,sourceIndexes}))};
const reader={question:'What is the first sample for?',answer:airports.answer,checks:airports.checks,references:[1],comparison,
  figure:{type:'sequence',unit:'',title:'Before commissioning',caption:'A sample process.',
  rows:['Buyers','Suppliers'].map(v=>({label:v,detail:'Ask the '+v,icon:'record',value:'',sourceIndexes}))}};
// Include enough distinct buyer commentary to exercise the scheduled long-form checks.
const chapters=airports.chapters.map(({heading,text},i)=>({heading,text:text+'\n\n'+
  ['For the first enquiry','For prototype acceptance','At the factory','For dispatch','At handover'][i]+
  ', the team can ask the supplier to mark the affected room types against the order, identify the revision in force and record the outstanding decisions beside the relevant drawing. This gives each trade a common starting point when the order quantities change.'}));
const article={title:airports.headline,summary:airports.deck,practice:'Hospitality',body:chapters.map(s=>s.text).join('\n'),
  sources:['buyer','supplier'].map(v=>({title:v,url:'https://example.org/'+v})),verification:{report:'VERIFIED\nSource checks complete.'},
  sections:chapters.map(({heading,text},i)=>({heading,text,sourceIndexes,...i===0?{reader}:{}}))};
const config={mode:'enabled',settings:{},secrets:{api_key:'test-only'}};
const reply=o=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(o)}]}]});
const origin='https://indiagully.com';

test('separate leases preserve art, retry one failed call and one rejected view, publish one matched online and print edition',async()=>{
 const db=new PGlite();
 try{
  const rpc=await fixture(db);
  const call=p=>rpc('ig_perspective_worker',p);
  await assert.rejects(db.query("select public.ig_perspective_worker('wrong','{}')"),/Server required/);
  await assert.rejects(db.query('select * from ig_private.perspective_frames'),/permission denied/);
  const initial=await call({action:'claim'});
  await assert.rejects(call({action:'publish',run_id:initial.run_id,article}),/Illustrated edition/);
  await call({action:'queue_art',run_id:initial.run_id,article});
  const keys=['flight','arrival','samples','twin'];
  const calls=[0,0,0,0];let reviews=0,proofs=0,launches=0,prior;
  const fetcher=async(url,options)=>{
    const req=JSON.parse(options.body);
    if(url.endsWith('/responses')){
      if(req.text.format.name==='perspective_art_direction'){
        assert.match(req.input,/airport hotels/);
        assert.ok(!req.input.includes('verification'));
        return reply({direction:'Warm side lighting.',scenes:keys.map(name=>name+' scene for the feature, shot on location in an imagined interior with teak panels and brushed brass fittings.')});
      }
      reviews++;
      assert.equal(req.input[0].content.filter(c=>c.type==='input_image').length,4);
      return reply({frames:keys.map((k,slot)=>({slot,approved:slot!==3||reviews>1,reason:'Use a view from the side.',alt:k+' room interior',caption:'The '+k+' and its fittings.'}))});
    }
    assert.equal(url,'https://api.openai.com/v1/images/generations');
    const slot=keys.findIndex(k=>req.prompt.includes(k+' scene for the feature'));
    assert.equal(req.size,slot?'1536x1024':'1024x1536');
    assert.equal(req.quality,'high');
    calls[slot]++;
    if(slot===1&&calls[1]===1)return new Response(null,{status:429});
    if(slot===3&&calls[3]===2)assert.match(req.prompt,/view from the side/);
    const jpeg=await sharp('public/images/perspectives/press-'+keys[slot]+'.jpg')
      .resize(slot?1536:1024,slot?1024:1536).jpeg().toBuffer();
    return Response.json({data:[{b64_json:jpeg.toString('base64')}]});
  };
  for(let i=0;i<10;i++){
    const run=await call({action:'claim'});
    assert.equal(run?.stage,'art');
    assert.equal(await call({action:'claim'}),null);
    if(prior)await assert.rejects(call({...prior,action:'save_frame',slot:0}),/lease expired/);
    prior={run_id:run.run_id,lease:run.lease};
    const result=await advanceArtwork({run,config,fetcher,rpc,proof:async(it,files)=>{
      const bytes=await createJournalPDF(it,origin,files);
      const pdf=await PDFDocument.load(bytes);
      assert.ok(pdf.getPageCount()>=4);
      for(const file of files)assert.ok(Buffer.from(bytes).includes(file));
      proofs++;
    }});
    if(result.status==='published'){launches++;break}
    assert.equal(result.status,'illustrating');
  }
  assert.equal(proofs,1);assert.equal(launches,1);
  assert.deepEqual(calls,[1,2,1,2]);assert.equal(reviews,2);
  assert.equal(await call({action:'claim'}),null);
  await db.exec('reset role');
  const rows=(await db.query('select * from ig_public_content')).rows;
  assert.equal(rows.length,1);
  const item=presentEdition(rows[0]);
  const frames=journalFrames(item);
  assert.deepEqual(frames.map(f=>f.section),[-1,0,2,4]);
  assert.equal(item.public_data.image,frames[0].src);
  assert.equal(detailSchema(item,origin)['@graph'].find(x=>x['@type']==='Article').image,origin+frames[0].src);
  assert.ok(!JSON.stringify(rows[0]).includes('base64'));
  const data=await readJournalFiles(item,rpc);
  assert.deepEqual(data.map(imageHash),frames.map(f=>f.sha));
  assert.throws(()=>checkedFiles(item,data.slice().reverse()),/do not match/);
  assert.equal(await call({action:'read_frame',content_id:item.id,slot:1,sha:frames[2].sha}),null);
  assert.equal((await db.query('select count(*)::int as n from ig_private.perspective_art_jobs')).rows[0].n,0);
  await db.exec('delete from ig_public_content');
  assert.deepEqual(await readJournalFiles(item,rpc),[null,null,null,null]);
 }finally{await db.close()}
});
test('missing permission or an unrecoverable image puts the draft on hold, never a generic cover',async()=>{
 const actions=[];
 const run={run_id:'test',lease:'test',article,steps:1,attempts:[2,0,0,0],plan:{},frames:[]};
 for(const c of [config,{mode:'off'}]){
   const result=await advanceArtwork({run,config:c,rpc:async(_,p)=>actions.push(p.action)});
   assert.equal(result.status,'held');
 }
 assert.deepEqual(actions,['hold','hold']);
});

test('two provider refusals are returned for retry without approving or dropping an illustration',async()=>{
 const calls=[];
 const rpc=async(_,payload)=>{calls.push(payload);return true};
 const fetcher=async()=>Response.json({error:{code:'rate_limit_exceeded',message:'private'}},{status:429});
 const run={article,lease:'example',run_id:'test',queue_version:1,frames:[],feedback:{},attempts:[0,0,0,0],plan:{scenes:['a','b','c','d']}};
 const response=await advanceArtwork({config,rpc,run,fetcher});
 assert.deepEqual(response,{status:'waiting'});
 assert.equal(calls.at(-1).action,'backoff');
 assert.deepEqual(calls.at(-1).declined,[0,1]);
 assert.ok(!JSON.stringify(calls).includes('private'));
});
