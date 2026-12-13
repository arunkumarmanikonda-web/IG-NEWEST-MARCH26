import OrganicDetail from '../../../organic-detail';
import {organicMetadata} from '../../../../lib/organic-server';
import {notFound} from 'next/navigation';
import {publishedBySlug} from '../../../../lib/cms';
import PublishedContent from '../../../published-content';
export const dynamic='force-dynamic';
async function lookup(params){const{slug}=await params;return publishedBySlug('product',slug);}
export async function generateMetadata({params}){return organicMetadata(await lookup(params));}
export default async function ProductPage({params}){const item=await lookup(params);if(!item)notFound();return <><OrganicDetail item={item}/><PublishedContent item={item}/></>;}
