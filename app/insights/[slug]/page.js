import OrganicDetail from "../../organic-detail";
import {organicMetadata} from "../../../lib/organic-server";
import {articlePractice} from "../../../lib/customer-experience.mjs";
import {pageMeta} from '../../../lib/seo.mjs';
import Seo from '../../seo';
import {published} from '../../../lib/cms';
import PublishedContent from '../../published-content';
export const dynamic='force-dynamic';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {insights} from '../../../lib/content.mjs';
import {PageHero,ContactBand} from '../../components';
export function generateStaticParams(){return insights.map(x=>({slug:x.slug}))}
export async function generateMetadata({params}){const {slug}=await params;const records=await published('article');return records===null?pageMeta('/insights/'+slug):organicMetadata(records.find(x=>x.slug===slug))}
export default async function Article({params}){const {slug}=await params;const records=await published('article');if(records!==null){const item=records.find(x=>x.slug===slug);if(!item)notFound();return <><OrganicDetail item={item}/><PublishedContent item={item} related={records.filter(r=>r.slug!==slug).sort((a,b)=>Number(articlePractice(b).id===articlePractice(item).id)-Number(articlePractice(a).id===articlePractice(item).id)).slice(0,3)}/></>;}const x=insights.find(x=>x.slug===slug);if(!x)notFound();return <main id="main"><Seo path={'/insights/'+slug}/><PageHero eyebrow={x.category} title={x.title} description={x.summary}/><div className="article-layout"><aside><Link href="/insights">All perspectives</Link><p>IN THIS PERSPECTIVE</p>{x.sections.map(([title],i)=><a href={'#section-'+i} key={title}>{title}</a>)}</aside><article className="article-body">{x.sections.map(([title,text],i)=><section key={title} id={'section-'+i}><h2>{title}</h2><p>{text}</p></section>)}<p className="fine-note">General process guidance. The appropriate scope and specialist advice depend on the particular asset, business and transaction.</p></article></div><ContactBand/></main>}
