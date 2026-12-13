import {notFound,redirect} from 'next/navigation';
import OrganicDetail from '../../organic-detail';
import {organicMetadata} from '../../../lib/organic-server';
import {articlePractice} from '../../../lib/customer-experience.mjs';
import {published} from '../../../lib/cms';
import {journalArticle} from '../../../lib/journal-access';
import PerspectiveReader from '../perspective-reader';
export const dynamic='force-dynamic';
export async function generateMetadata({params}){
  const {item,archived}=await journalArticle((await params).slug);
  if(!item||archived)return {title:'Perspectives archive',robots:{index:false,follow:false}};
  return organicMetadata(item);
}
export default async function Article({params}){
  const result=await journalArticle((await params).slug);
  if(result.redirect)redirect(result.redirect);
  const {item,archived}=result;
  if(!item)notFound();
  const records=await published('article')||[];
  const match=r=>Number(articlePractice(r).id===articlePractice(item).id);
  const related=records.filter(r=>r.slug!==item.slug).sort((a,b)=>match(b)-match(a)).slice(0,3);
  return <>{!archived&&<OrganicDetail item={item}/>}<PerspectiveReader item={item} archived={archived} related={related}/></>;
}
