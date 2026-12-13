import {archiveFeature} from './perspective-editions.mjs';
import {articlePractice} from './customer-experience.mjs';
import {contentPath} from './content-routes.mjs';
import 'server-only';
import {cache} from 'react';
import {anonymousServerClient} from './runtime-config';
import {cmsConfigured,cmsMetadata} from './cms';
import {siteConfig} from './seo.mjs';
import {completeSnippet,publicCandidate,applyOrganicCopy,sectionAlternative,qualifiedMetadata} from './organic-search.mjs';

// Never delay an otherwise healthy page for a reporting outage.
const readCopies=cache(async(path)=>{
  if (!cmsConfigured() || !siteConfig().indexable) return [];
  try {
    const {data,error}=await anonymousServerClient().rpc('ig_organic_page_copy',{request_path:path})
      .abortSignal(AbortSignal.timeout(1200));
    if (!error && Array.isArray(data)) return data;
  } catch { /* Keep the original CMS fields. */ }
  console.warn("Organic metadata unavailable. Serving published copy.");
  return [];
});

export async function organicItem(item) {
  if (!publicCandidate(item)) return item;
  return applyOrganicCopy(item,await readCopies(contentPath(item)));
}

export async function organicMetadata(item) {
  const selected=await organicItem(item);
  const feature=selected===item && item?.kind==='article' ? archiveFeature(item) : null;
  const original=feature?{...item,seo_title:feature.searchTitle,seo_description:feature.description}:completeSnippet(item);
  const meta=qualifiedMetadata(cmsMetadata(selected===item?original:selected),item,selected);
  if(item?.kind!=='article')return meta;
  const origin=siteConfig().origin;
  const social=archiveFeature(item)?{title:item.title,description:item.summary}:{};
  return {...meta,authors:[{name:'India Gully',url:origin}],
    openGraph:{...meta.openGraph,...social,publishedTime:item.published_at,section:articlePractice(item).label,
      authors:[origin+'/leadership']},
    twitter:{...meta.twitter,...social,images:meta.openGraph.images}};

}

export async function sectionMetadata(path,meta) {
  return sectionAlternative(meta,path,await readCopies(path));
}
