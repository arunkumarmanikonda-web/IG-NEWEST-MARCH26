import { contentPath } from "./content-routes.mjs";
import { listingLifecycle } from "./listing-lifecycle.mjs";
import { articlePractice } from "./customer-experience.mjs";

const roots = {
  article: ["Perspectives", "/insights"],
  retail_space: ["Retail leasing", "/retail-leasing"],
  opportunity: ["Real estate listings", "/opportunities"],
};

export function publicCandidate(item) {
  if (!item || !Object.hasOwn(roots,item.kind) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug || "")) return false;
  const d = item.public_data || {};
  if (d.confidential != null && d.confidential !== false) return false;
  const state = listingLifecycle(item);
  if (state.archived || state.status !== "available" || state.customLabel) return false;
  if (item.kind === "retail_space" && d.units != null &&
    (!Array.isArray(d.units) || d.units.some(u => !["Available","To confirm"].includes(u?.status)))) return false;
  return true;
}

// Update only the search fields. cmsMetadata still supplies the canonical,
// publication status and any historical or availability qualification.
export function applyOrganicCopy(item, copies) {
  if (!publicCandidate(item) || !Array.isArray(copies)) return item;
  const row = copies.find(c => c?.path === contentPath(item) &&
    Date.parse(c.revision) === Date.parse(item.published_at));
  if (!row || typeof row.title !== "string" || typeof row.description !== "string" ||
    row.title.length < 12 || row.title.length > 64 || row.description.length < 40 ||
    row.description.length > 165 || /[<>\u0000-\u001f]/.test(row.title+row.description)) return item;
  return {...item, seo_title:row.title, seo_description:row.description};
}

export function detailSchema(item, origin) {
  if (!publicCandidate(item)) return null;
  const url = origin + contentPath(item);
  const [label,root] = roots[item.kind];
  const crumbs = [["Home",origin+"/"],[label,origin+root],[item.title,url]];
  const graph = [{
    "@type":"BreadcrumbList",
    itemListElement:crumbs.map(([name,item],index)=>({"@type":"ListItem",position:index+1,name,item})),
  }];
  if (item.kind === "article") {
    const media = item.public_data?.image;
    graph.push({
      "@type":"Article",headline:item.title,description:item.summary,mainEntityOfPage:url,
      datePublished:item.published_at,inLanguage:"en-IN",
      ...(typeof media === "string" && /^\/images\/[a-zA-Z0-9._/-]+$/.test(media)
        ? {image:new URL(media,origin).href} : {}),
      publisher:{"@type":"Organization","@id":origin+"/#organization",name:"India Gully",url:origin},
    });
  }
  return {"@context":"https://schema.org","@graph":graph};
}

// Use the same topic classification as Perspectives. Commercial links never
// turn portfolio references, restricted records or closed units into offers.
export function practiceResources(topic, articles, spaces) {
  const reading = (articles || []).filter(x=>publicCandidate(x) && x.kind==="article" &&
    articlePractice(x).id === topic);
  const mandates = ["real-estate","retail-leasing"].includes(topic)
    ? (spaces || []).filter(x=>publicCandidate(x) && x.kind==="retail_space" &&
      x.public_data?.confidential===false && listingLifecycle(x).isAvailable) : [];
  const recent = (a,b)=> Date.parse(b.published_at)-Date.parse(a.published_at) || a.slug.localeCompare(b.slug);
  return [...mandates.sort(recent).slice(0,2),...reading.sort(recent)].slice(0,3).map(x=>({
    href:contentPath(x), title:x.title, type:x.kind==="article"?"Perspective":"Space details",
  }));
}

export function sectionAlternative(meta,path,copies) {
  const choice=Array.isArray(copies) && copies.find(row=>row?.path===path &&
    row.sourceTitle===meta.title && row.sourceDescription===meta.description);
  if (!choice || typeof choice.title!=="string" || typeof choice.description!=="string" ||
      !choice.title || !choice.description || choice.title.length>64 || choice.description.length>165) return meta;
  const wording={title:choice.title,description:choice.description};
  return {...meta,...wording,
    ...(meta.openGraph?{openGraph:{...meta.openGraph,...wording}}:{}),
    ...(meta.twitter?{twitter:{...meta.twitter,...wording}}:{})};
}

// The CMS normally prepends two status sentences. When the tested wording
// already identifies a portfolio reference, keep the full title qualification
// and avoid a third repetition in the snippet. Other statuses always win.
export function qualifiedMetadata(meta,original,selected) {
  if (selected===original || !publicCandidate(selected) || selected.kind!=="opportunity" ||
      !listingLifecycle(selected).isPortfolio || !/\bportfolio reference\b/i.test(selected.seo_description)) return meta;
  const description=selected.seo_description;
  return {...meta,description,openGraph:{...meta.openGraph,description},twitter:{...meta.twitter,description}};
}
