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
  return qualifiedMetadata(cmsMetadata(selected===item?completeSnippet(item):selected),item,selected);
}

export async function sectionMetadata(path,meta) {
  return sectionAlternative(meta,path,await readCopies(path));
}
