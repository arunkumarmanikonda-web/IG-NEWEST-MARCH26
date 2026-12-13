import {archiveFeature,leadProfiles,referenceList} from './perspective-editions.mjs';
import { contentPath } from "./content-routes.mjs";
import { listingLifecycle } from "./listing-lifecycle.mjs";
import { articlePractice } from "./customer-experience.mjs";

const roots = {
  product: ["HORECA", "/horeca"],
  retail_requirement: ["Retail leasing", "/retail-leasing"],
  project: ["Our work", "/our-work"],
  person: ["Leadership", "/leadership"],
  practice: ["Practices", "/practices"],
  page: null, faq: null,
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
  const section = roots[item.kind];
  const crumbs = [["Home",origin+"/"]];
  if (section) crumbs.push([section[0],origin+section[1]]);
  crumbs.push([item.title,url]);
  const graph = [{
    "@type":"BreadcrumbList",
    itemListElement:crumbs.map(([name,item],index)=>({"@type":"ListItem",position:index+1,name,item})),
  }];
  if (item.kind === "article") {
    const media = item.public_data?.image;
    graph.push({
      "@type":"Article",headline:item.title,description:item.summary,mainEntityOfPage:url,
      datePublished:item.published_at,...(archiveFeature(item)?{dateModified:"2026-12-13"}:{}),inLanguage:"en-IN",url,
      author:{"@type":"Organization","@id":origin+"/#organization",name:"India Gully",url:origin},
      editor:leadProfiles(origin),articleSection:articlePractice(item).label,
      ...(referenceList(item).length?{citation:referenceList(item).map(s=>s.url)}:{}),
      ...(typeof media === "string" && /^\/images\/[a-zA-Z0-9._/-]+$/.test(media)
        ? {image:new URL(media,origin).href} : {}),
      publisher:{"@type":"Organization","@id":origin+"/#organization",name:"India Gully",url:origin},
    });
  }
  if (item.kind === "product") {
    const d = item.public_data || {};
    // Quotes are individual. There is no public price, stock promise or rating.
    const product={"@type":"Product",name:item.title,url,description:item.summary || item.seo_description};
    if (typeof d.sku==="string" && d.sku) product.sku=d.sku;
    if (typeof d.category==="string" && d.category) product.category=d.category;
    if (typeof d.brand==="string" && d.brand) product.brand={"@type":"Brand",name:d.brand};
    if (typeof d.image==="string" && /^\/images\/[a-zA-Z0-9._/-]+$/.test(d.image))
      product.image=new URL(d.image,origin).href;
    graph.push(product);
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
    row.sourceTitle===(meta.title?.absolute??meta.title) && row.sourceDescription===meta.description);
  if (!choice || typeof choice.title!=="string" || typeof choice.description!=="string" ||
      !choice.title || !choice.description || choice.title.length>64 || choice.description.length>165) return meta;
  const wording={title:choice.title,description:choice.description};
  return {...meta,...wording,...(meta.title?.absolute?{title:{absolute:choice.title}}:{}),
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

// Use complete sentences when the source is a clipped CMS excerpt. Never
// manufacture product attributes or change protected availability wording.
export function completeSnippet(item) {
  if (!publicCandidate(item) || !["product","article","opportunity"].includes(item.kind) ||
      listingLifecycle(item).isHistorical) return item;
  const text=(item.seo_description||item.summary||"").trim();
  if (text.length<=165 && /[.?!]$/.test(text)) return item;
  const sentences=text.slice(0,165).match(/^.{40,164}[.?!](?=\s|$)/u)?.[0];
  if (sentences) return {...item,seo_description:sentences};
  if (text.length>0 && text.length<150) return item;
  const fallback=item.kind==="product" ? "Review specifications for "+item.title+" and request a project quotation from India Gully."
    : item.kind==="article" ? "Read India Gully’s perspective on “"+item.title.replace(/\.$/,"")+"”."
    : "Review the public brief for "+item.title+" and confirm the latest details with India Gully.";
  return fallback.length<=165 ? {...item,seo_description:fallback} : item;
}
