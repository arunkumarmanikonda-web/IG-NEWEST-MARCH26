import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {portalReturn} from '../lib/portal-return.mjs';
import {appFileLink} from '../lib/app-download.mjs';

const migration=await readFile(new URL('../supabase/migrations/20261213162825_perspective_member_archive.sql',import.meta.url),'utf8');
test('publication retires one issue, respects session and policy, keeps withdrawn and corrected articles private',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`
 create role anon;create role authenticated;
 create schema auth;create schema ig_private;
 grant usage on schema ig_private to anon,authenticated;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.reader',true),'')::uuid$$;
 create function ig_private.valid_identity() returns boolean language sql stable as $$select current_setting('test.valid',true)='yes'$$;
 create function ig_private.signin_status() returns jsonb language sql stable as $$ select jsonb_build_object('accepted',current_setting('test.consent',true)='yes','verified',current_setting('test.verified',true)='yes') $$;
 create function ig_private.integration_server(text) returns boolean language sql as $$select $1='test'$$;
 create table public.ig_profiles(id uuid,status text,must_change_password boolean,roles text[]);
 create table public.ig_public_content(id uuid default gen_random_uuid() primary key,kind text,slug text,public_data jsonb default '{}',published_at timestamptz default now());
 grant select on public.ig_public_content to anon,authenticated;
 alter table public.ig_public_content enable row level security;
 create policy public_content_read on public.ig_public_content for select to anon,authenticated using (true);
 insert into public.ig_public_content(kind,slug,published_at) select 'article','issue-'||i,now()-(6-i)*interval '1 day' from generate_series(1,5)i;
 insert into public.ig_public_content(kind,slug) values ('product','sku');
 create view ig_private.organic_inventory with (security_invoker=true) as select kind,'/insights/'||slug path from public.ig_public_content;
 insert into public.ig_profiles values('00000000-0000-4000-a000-000000000001','active',false,array['client']);
 `);
 await db.exec(migration);
 const list=async(table='public.ig_public_content',col='slug')=>(await db.query('select '+col+' as s from '+table+' order by 1')).rows.map(r=>r.s);
 const live=['issue-3','issue-4','issue-5','sku'];
 assert.equal((await list('ig_private.organic_inventory','path')).length,4);
 await db.exec("set role anon");
 assert.deepEqual(await list(),live);
 await assert.rejects(db.query("select public.ig_perspective_index('wrong','{}')"),/Server required/);
 assert.equal((await db.query(`select jsonb_array_length(public.ig_perspective_index('test','{"action":"coverage"}')) n`)).rows[0].n,5);
 await db.exec("reset role; set role authenticated; set test.reader='00000000-0000-4000-a000-000000000001';set test.valid='yes';set test.consent='no'");
 assert.deepEqual(await list(),live);
 await db.exec("set test.consent='yes'");
 assert.equal((await list()).length,6);
 await db.exec("set test.valid='no'");
 assert.deepEqual(await list(),live);
 await db.exec("reset role;set test.valid='yes';update public.ig_profiles set roles=array['owner'];set role authenticated");
 assert.deepEqual(await list(),live);
 await db.exec("set test.verified='yes'");
 assert.equal((await list()).length,6);
 await db.exec("reset role;insert into public.ig_public_content(kind,slug) values('article','issue-6');set role anon");
 assert.deepEqual(await list(),['issue-4','issue-5','issue-6','sku']);
 await db.exec("reset role;update public.ig_public_content set published_at=now() where slug='issue-1';delete from public.ig_public_content where slug='issue-6';set role anon");
 assert.deepEqual(await list(),['issue-4','issue-5','sku']);
 await db.exec("reset role;set role authenticated");
 assert.deepEqual(await list(),['issue-1','issue-2','issue-3','issue-4','issue-5','sku']);
 } finally {await db.close()}
});
test('a login return can only target an internal journal path',()=>{
 for(const path of ['/insights/archive','/insights/transaction-ready','/insights/transaction-ready/edition.pdf'])assert.equal(portalReturn(path),path);
 for(const path of ['//bad/insights/archive','/insights/../admin','/insights/archive?next=//bad','/insights/%2f%2fbad'])assert.equal(portalReturn(path),null);
 assert.equal(appFileLink('/insights/transaction-ready/edition.pdf','https://indiagully.com'),true);
});
