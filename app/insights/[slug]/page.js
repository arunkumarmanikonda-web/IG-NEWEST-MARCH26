import {notFound} from 'next/navigation';
import OrganicDetail from '../../organic-detail';
import {organicMetadata} from '../../../lib/organic-server';
import {articlePractice} from '../../../lib/customer-experience.mjs';
import {published} from '../../../lib/cms';
import {insights} from '../../../lib/content.mjs';
import {presentEdition} from '../../../lib/perspective-editions.mjs';
import PerspectiveReader from '../perspective-reader';
export const dynamic='force-dynamic';
export function generateStaticParams(){return insights.map(x=>({slug:x.slug}))}
async function articles(){
  return await published('article') ?? insights.map(x=>({
    ...x,kind:'article',public_data:{sector:x.category,image:x.image},
    body:x.sections.map(([title,body])=>'## '+title+'\n\n'+body).join('\n\n')
  }));
}
export async function generateMetadata({params}){
  const {slug}=await params;
  return organicMetadata((await articles()).find(x=>x.slug===slug));
}
export default async function Article({params}){
  const {slug}=await params,records=(await articles()).map(presentEdition);
  const item=records.find(x=>x.slug===slug);
  if(!item)notFound();
  const match=r=>Number(articlePractice(r).id===articlePractice(item).id);
  const related=records.filter(r=>r.slug!==slug).sort((a,b)=>match(b)-match(a)).slice(0,3);
  return <><OrganicDetail item={item}/><PerspectiveReader item={item} related={related}/></>;
}
