import {headers} from 'next/headers';
import {contentPath} from '../lib/content-routes.mjs';
import {organicItem} from '../lib/organic-server';
import {detailSchema} from '../lib/organic-search.mjs';
import {jsonLd,siteConfig} from '../lib/seo.mjs';

export default async function OrganicDetail({item}) {
  const data=detailSchema(item,siteConfig().origin);
  if (!data) return null;
  const tested=await organicItem(item);
  return <script nonce={(await headers()).get('x-nonce')} type="application/ld+json"
    data-organic-page={tested!==item ? contentPath(item) : undefined}
    dangerouslySetInnerHTML={{__html:jsonLd(data)}}/>;
}
