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

export function researchOrder(coverage, preferredTopic) {
  if (preferredTopic?.trim()) return [];
  const latest=coverage.at(-1)?.last;
  const fresh=latest ? coverage.filter(p=>!p.last || Date.parse(p.last)<Date.parse(latest)) : coverage;
  return (fresh.length ? fresh : coverage).map(p=>p.title);
}
