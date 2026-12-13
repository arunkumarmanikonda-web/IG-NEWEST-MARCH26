import 'server-only';
import {cache} from 'react';
import {cmsConfigured,published,publishedItem} from './cms';
import {accountContext} from './supabase/server';
import {accountDestination} from './sign-in.mjs';
import {integrationRpc} from './runtime-config';
import {readRegister} from './registers.mjs';
import {presentEdition} from './perspective-editions.mjs';
export const journalLogin=path=>'/login?next='+encodeURIComponent(path);

async function access(path){
  if(!cmsConfigured())return {redirect:'/login'};
  const {user,profile,client,signInStatus}=await accountContext();
  if(!user||user.is_anonymous)return {redirect:journalLogin(path)};
  const next=accountDestination(profile,signInStatus);
  if(!profile||profile.status!=='active'||!signInStatus?.accepted||!['/account','/admin'].includes(next))
    return {redirect:next};
  return {client};
}

// Only the public, cookie-free projection is ever used for the homepage,
// feeds, metadata or recommendations. Member requests also require RLS.
export const journalArticle=cache(async(slug,download=false)=>{
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug||'')||slug.length>200||slug==='archive')return {};
  const path='/insights/'+slug+(download?'/edition.pdf':'');
  const current=await publishedItem('article',slug);
  if(current)return {item:presentEdition(current),archived:false};
  if(!cmsConfigured())return {};
  const {client,redirect}=await access(path);
  if(!client){
    if(!process.env.INTEGRATION_MASTER_KEY)return {};
    const retired=await integrationRpc('ig_perspective_index',{action:'archived',slug});
    return retired===true?{redirect}:{};
  }
  const {data,error}=await client.from('ig_public_content').select('*').eq('kind','article').eq('slug',slug).maybeSingle();
  if(error)throw new Error('The archive could not be read.');
  return data?{item:presentEdition(data),archived:true}:{};
});

export async function memberArchive(){
  const {client,redirect}=await access('/insights/archive');
  if(!client)return {redirect};
  const [current,{data,error}]=await Promise.all([
    published('article'),
    readRegister(()=>client.from('ig_public_content').select('*').eq('kind','article'),'published_at')
  ]);
  if(error||!current)throw new Error('The archive could not be read.');
  const open=new Set(current.map(row=>row.id));
  return {records:data.filter(row=>!open.has(row.id)).map(presentEdition)};
}
