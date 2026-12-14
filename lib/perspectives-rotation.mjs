import {articlePractice} from './customer-experience.mjs';

// Only public articles count. Research attempts, held drafts and unpublished
// stories must never push a practice to the back of the editorial queue.
export function practiceCoverage(practices, articles) {
  const key = text => String(text ?? '').trim().toLowerCase();
  const rows = new Map();
  const byTitle = new Map();
  for (const p of practices) {
    const id = key(p.slug), title = String(p.title ?? '').trim();
    if (!id || !title || rows.has(id) || byTitle.has(key(title))) continue;
    const row = {slug:id, title, count:0, last:null};
    rows.set(id, row);
    byTitle.set(key(title), row);
  }
  for (const article of articles) {
    const sector = article.sector ?? article.public_data?.sector;
    const row = byTitle.get(key(sector)) ?? rows.get(key(sector)) ??
      rows.get(articlePractice({category:sector}).id);
    if (!row || !Number.isFinite(Date.parse(article.published_at))) continue;
    row.count++;
    if (!row.last || Date.parse(row.last)<Date.parse(article.published_at)) row.last=article.published_at;
  }
  // Stable sort preserves the live practice directory's order on a tie.
  return [...rows.values()].sort((a,b) =>
    (a.last ? Date.parse(a.last) : -Infinity) - (b.last ? Date.parse(b.last) : -Infinity) ||
    a.count-b.count);
}

export function researchOrder(coverage) {
  const latest=coverage.at(-1)?.last;
  const fresh=latest ? coverage.filter(p=>!p.last || Date.parse(p.last)<Date.parse(latest)) : coverage;
  return (fresh.length ? fresh : coverage).map(p=>p.title);
}

// Source labels alone cannot establish what business the subject operates.
// The independent reviewer classifies the full story as a separate check.
const signals={
  'Industrial manufacturing':/\b(?:manufactur\w*|factor(?:y|ies)|production line|assembly line|foundr\w*|industrial plant)\b/i,
  'Visitor attractions':/\b(?:attractions?|venues?|parks?|museums?|visitors?|theatres?|ticketing|audiences?|concerts?|cinemas?)\b/i,
  'Commercial property':/\b(?:offices?|business parks?|commercial (?:building|propert\w*|space|real estate)|workspaces?|coworking|campus)\b/i,
  'Consumer retail':/\b(?:retail\w*|malls?|shop\w*|stores?|showrooms?)\b/i,
  'Hotels and lodging':/\b(?:hotels?|resorts?|guestrooms?|lodging|room nights?|accommodation|inns?)\b/i,
  'Transport and logistics':/\b(?:transport\w*|logistics|warehous\w*|freight|cargo|rail\w*|ports?|shipping|trucks?|aviation|airports?|fleet)\b/i,
  'Food service':/\b(?:restaurants?|caf[eé]s?|kitchens?|catering|caterers?|food ?service|canteens?|cafeterias?|meals?|bakeries|bakery)\b/i,
};
export const industryNames=Object.keys(signals);

export function checkAssignment(assignment,practices,resume){
  if(!assignment)return;
  const {round,practice,industry}=assignment;
  if(!Number.isInteger(round)||round<1||!practices.includes(practice)||!industryNames.includes(industry))
    throw new Error('Unknown editorial assignment. Check the live practice directory.');
  const prior=resume?.context?.assignment;
  if(resume&&(prior?.round!==round||prior?.practice!==practice||prior?.industry!==industry))
    throw new Error('The saved draft belongs to a different editorial assignment.');
}

export function checkIndustry(draft,sections,assignment){
  if(!assignment)return;
  const headline=draft.title+' '+draft.summary;
  const text=sections.map(s=>s.heading+' '+s.text);
  const signal=signals[assignment.industry];
  if(!signal||text.filter(t=>signal.test(t)).length<2)
    throw new Error('Industry hold. The commercial case does not develop the assigned industry.');
  if(assignment.industry!=='Hotels and lodging'){
    const lodging=signals['Hotels and lodging'];
    if(lodging.test(headline)||text.filter(t=>lodging.test(t)).length>=2)
      throw new Error('Industry hold. A lodging case cannot take a non-lodging turn.');
  }
}
