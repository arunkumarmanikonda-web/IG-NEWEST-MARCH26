import { contentPath } from "./content-routes.mjs";
import { listingLifecycle } from "./listing-lifecycle.mjs";

const audiences = {opportunity: "real-estate", product: "horeca", project: "hospitality", retail_space:"retail-leasing", retail_requirement:"retail-leasing"};
const listingLetters = {
  opportunity: ['property', 'Would you like to discuss the transaction terms or arrange a site visit? Please reply with a convenient time.'],
  product: ['product', 'If you share the quantity and delivery location you have in mind, our procurement team can prepare a quotation.'],
  project: ['project', 'If you are planning a similar project, we would be glad to discuss the scope and timing with you.'],
  retail_space: ['retail space', 'Would this location suit your expansion plans? Reply with your space requirement and we can discuss the fit.'],
  retail_requirement: ['brand requirement', 'If you have a site that might suit this requirement, please reply with its location and available area.'],
};

function listingLetter(row, path) {
  const [kind, invitation] = listingLetters[row.kind];
  const data=row.public_data||{};
  const location=data.city ? ' in '+data.city : '';
  let opening='I’m sharing our brief on '+row.title.trim().replace(/[.!?]$/,'')+'.';
  let detail=row.summary?.trim();
  if (row.kind==='opportunity' && data.asset_class && data.transaction_type) {
    const area=Number(data.area);
    const units={sf:'sq ft',sqft:'sq ft','sq ft':'sq ft',sqm:'sq m','sq m':'sq m',acres:'acres'};
    const unit=units[String(data.area_unit||'').toLowerCase()];
    const size=area>0 && Number.isFinite(area) && unit ? new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(area)+' '+unit : '';
    const transaction=String(data.transaction_type).trim().toLowerCase();
    const title=row.title.trim().replace(/[.!?]$/,'');
    const split=title.toLowerCase().indexOf(' '+transaction+' at ');
    if (split>0) {
      const property=title.slice(0,split), address=title.slice(split+transaction.length+5);
      opening='I’m writing about '+property+' at '+address+', which is available for '+transaction+'.';
      detail=size?'The listed area is '+size+'. The attached brief gives an overview of the property and its location.':'The attached brief gives an overview of the property and its location.';
    } else {
      detail='The brief covers the '+transaction+' of this '+String(data.asset_class).toLowerCase()+' property'+location+'.'+(size?' The listed area is '+size+'.':'');
    }
  }
  return [opening,detail,invitation,'View the '+kind+': https://indiagully.com'+path].filter(Boolean).join('\n\n');
}

export function practiceUpdate(row) {
  const practice = audiences[row.kind] && (row.practice || audiences[row.kind]);
  if (!practice || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) || !row.title?.trim()) return null;
  // Retained property records are readable references, not active marketing inventory.
  if (row.kind === "opportunity" && !listingLifecycle(row).isAvailable) return null;
  const path = contentPath(row);
  const title = row.title.trim();
  return {id:row.id, version:row.version, kind:row.kind, title, summary:row.summary || "", path, practice,
    campaign: {title:("Practice update · "+title).slice(0,180), practice,
      subject:title.replace(/[\r\n]+/g," ").slice(0,180),
      body:listingLetter(row,path) } };
}

export async function recentUpdates(client, practices) {
  const kinds = Object.keys(audiences).filter(kind=>practices.includes(audiences[kind]));
  if (!kinds.length) return [];
  const responses = await Promise.all(kinds.map(kind=>client.from("ig_public_content")
    .select("id,kind,title,summary,slug,public_data,published_at").eq("kind",kind)
    .order("published_at",{ascending:false}).limit(6)));
  return responses.flatMap(result=>result.data || []).sort((a,b)=>b.published_at.localeCompare(a.published_at))
    .map(practiceUpdate).filter(Boolean);
}
