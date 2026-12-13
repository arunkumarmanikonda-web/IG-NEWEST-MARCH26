import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

const migrations = new URL("../supabase/migrations/",import.meta.url);
const file = readdirSync(migrations).find(name=>name.endsWith("_organic_search_engine.sql"));
const migration = readFileSync(new URL(file,migrations),"utf8");
const expansion = readdirSync(migrations).filter(name=>/_sitewide_(organic_(inventory|report|page_copy|search)|public_page_counters)\.sql$/.test(name))
  .sort().map(file=>readFileSync(new URL(file,migrations),"utf8")).join("\n");
const today = "(now() at time zone 'America/Los_Angeles')::date";

test("search cycle respects access, coverage, sample size, publication changes and rollback", async () => {
  const db = new PGlite();
  const rows = async (sql,args=[]) => (await db.query(sql,args)).rows;
  const value = async (sql,args) => Object.values((await rows(sql,args))[0])[0];
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema ig_private; create schema auth; create schema cron;
      create function cron.schedule(text,text,text) returns int language sql as 'select 1';
      create function public.ig_careers_public() returns jsonb language sql as
        $$select '{"settings":{"enabled":true},"jobs":[{"slug":"cook","title":"Cook"}]}'::jsonb$$;
      create function auth.uid() returns uuid language sql as 'select gen_random_uuid()';
      create function ig_private.allowed(text) returns boolean language sql as
        $$select coalesce(current_setting('app.manager',true)='yes',false)$$;
      create function public.ig_require_staff_workspace() returns void language plpgsql as $$
        begin if current_setting('app.staff',true) is distinct from 'yes' then raise exception 'MFA required'; end if; end $$;
      create table ig_private.traffic_daily(day date,page text,channel text,visits int,contacts int);
      create table ig_private.search_daily(day date primary key);
      insert into ig_private.search_daily select ${today}-n from generate_series(1,100) n;
      create table public.ig_public_content(kind text,slug text,title text,summary text,seo_title text,seo_description text,
        public_data jsonb,published_at timestamptz);
      insert into public.ig_public_content select 'opportunity','office-'||n,'Office tower '||n,
        'Review this building and discuss your property requirements.','','',
        jsonb_build_object('city','Mumbai','confidential',n=5,'listing_archived',n=6,
          'listing_status',case when n=7 then 'sold' else 'available' end),
        now()-interval '60 days' from generate_series(1,7) n;
    `);
    await db.exec(migration);
    await db.exec(expansion);
    const sample = Array.from({length:7},(_,i)=>({path:'/opportunities/office-'+(i+1),clicks:1,impressions:i===3?75:250,position:9}));
    sample.push({path:'/admin/private',clicks:0,impressions:180,position:6});
    const ingest = (offset=1,property="https://indiagully.com/") =>
      value(`select ig_private.import_organic_pages($1,${today}-${offset+27},${today}-${offset},$2::jsonb)`,[property,JSON.stringify(sample)]);
    const cycle = ()=>value("select ig_private.run_organic_search()");
    const copy = ()=>value("select public.ig_organic_copy()");
    assert.equal(await value("select has_function_privilege('anon','ig_private.run_organic_search()','execute')"),false);
    assert.equal(await value("select has_function_privilege('authenticated','ig_private.import_organic_pages(text,date,date,jsonb)','execute')"),false);
    assert.equal(await value("select has_function_privilege('anon','public.ig_organic_report()','execute')"),false);
    await assert.rejects(value("select public.ig_organic_report()"),/MFA required/);
    await db.exec("set app.staff='yes'");
    await assert.rejects(value("select public.ig_organic_control('resume')"),/Settings access/);
    await assert.rejects(ingest(1,"https://www.indiagully.com/"),/complete/);
    await assert.rejects(ingest(0),/complete/);
    assert.equal(await ingest(6),7);
    await db.exec("set app.manager='yes'; select public.ig_organic_control('resume')");
    assert.equal(await cycle(),0);
    assert.equal(await ingest(),7);
    assert.equal(await ingest(),7);
    assert.equal(await cycle(),3);
    assert.equal(await cycle(),0);
    assert.equal((await copy()).length,3);
    assert.deepEqual(Object.keys((await copy())[0]).sort(),['description','path','revision','sourceDescription','sourceTitle','title']);
    assert.equal((await value("select public.ig_organic_report()")).tests.length,3);
    // Publishing requires no new preset, queue, site build or manual inclusion.
    await db.exec(`insert into public.ig_public_content
      select kind,slug,'Kitchen supplies and planning','A complete public summary for hotel owners and procurement teams.','','',
        '{"brand":"Example","sku":"EX-123","city":"Noida"}'::jsonb,now()-interval '40 days'
      from (values ('product','sku-ex-123'),('article','kitchen-planning'),('retail_requirement','hotel-site'),
        ('opportunity','new-site'),('page','company-story'),('page','website-editor-home')) q(kind,slug)`);
    const paths=['/horeca/products/sku-ex-123','/insights/kitchen-planning','/retail-leasing/requirements/hotel-site','/opportunities/new-site'];
    const inventory=(await value("select public.ig_organic_report()")).inventory;
    for (const path of paths) {
      assert.ok(inventory.some(r=>r.path===path && r.state==='Awaiting Google' && r.clicks===null));
      sample.push({path,clicks:0,impressions:153,position:8});
    }
    assert.ok(inventory.some(r=>r.path==='/careers/cook'));
    assert.ok(inventory.some(r=>r.path==='/opportunities/office-5' && r.state==='Public teaser only'));
    assert.equal(inventory.filter(r=>r.path==='/about').length,1);
    assert.ok(!inventory.some(r=>r.path.includes('website-editor') || r.path.includes('admin')));
    assert.equal(await ingest(),11);
    assert.equal(await cycle(),4);
    assert.equal((await copy()).length,7);
    assert.equal((await value('select public.ig_organic_page_copy($1)',[paths[0]])).length,1);
    assert.deepEqual(await value("select public.ig_organic_page_copy('/admin')"),[]);
    await db.exec("delete from public.ig_public_content where slug in ('sku-ex-123','kitchen-planning','hotel-site','new-site')");
    assert.equal((await copy()).length,3);
    assert.equal(await cycle(),0);
    assert.equal(await value("select count(*)::int from ig_private.organic_tests where status='superseded'"),4);
    await db.exec("update public.ig_public_content set published_at=now() where slug='office-1'");
    assert.equal((await copy()).length,2);
    await cycle();
    assert.equal(await value("select status from ig_private.organic_tests where path='/opportunities/office-1'"),"superseded");
    await db.exec(`update ig_private.organic_tests set review_day=${today}-1, baseline_day=${today}-38,
      started_at=now()-interval '36 days' where status='testing';
      update ig_private.organic_windows set clicks=case when path='/opportunities/office-2' then 15 else 0 end
        where through_day=${today}-1`);
    await cycle();
    assert.equal((await copy()).length,1);
    assert.equal(await value("select status from ig_private.organic_tests where path='/opportunities/office-2'"),"kept");
    assert.equal(await value("select status from ig_private.organic_tests where path='/opportunities/office-3'"),"restored");
    assert.equal(await value("select ig_private.organic_decision(1,200,7,2,175,7)"),"inconclusive");
    assert.equal(await value("select ig_private.organic_decision(2,300,8,8,50,6)"),"inconclusive");
    await db.exec("select public.ig_organic_control('pause')");
    assert.deepEqual(await copy(),[]);
    await db.exec("select public.ig_organic_control('resume'); select public.ig_organic_control('stop',id) from ig_private.organic_tests where status='kept'");
    assert.equal(await cycle(),0);
    assert.deepEqual(await copy(),[]);
  } finally { await db.close(); }
});
