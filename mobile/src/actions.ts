import { ORIGIN, canonicalUrl, entryKey, filterEntries } from './domain.ts';
import type { Catalogue, Entry } from './domain.ts';

export const ARCHIVE = ORIGIN + '/insights/archive';
export const MAX_PDF = 32 * 1024 * 1024;

// A fragment keeps the proposed public IDs out of the HTTP request. Only
// the website can confirm a merge into a signed-in account.
export function shortlistUrl(entries: Entry[]) {
  const ids = [...new Set(entries.filter(e => e.type === 'listing' && e.listing_is_available &&
    /^\/(opportunities|retail-leasing\/(spaces|requirements))\//.test(publicPath(e.href) || '')).map(e => e.id))];
  if (ids.length > 100 || ids.some(id => !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))) return null;
  return ORIGIN + '/shortlist' + (ids.length ? '#from-app=' + ids.join(',') : '');
}

// Only public, canonical resources qualify. Never forward session links or
// workspace downloads through the public export or sharing code.
export function publicPath(url: string) {
  const safe = canonicalUrl(url);
  if (!safe) return null;
  const path = new URL(safe).pathname;
  if (safe !== ORIGIN + path || path === '/insights/archive') return null;
  return /^\/(?:insights|opportunities|retail-leasing\/(?:spaces|requirements)|horeca\/products|practices)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) || path === '/horeca' ? path : null;
}
export function pdfUrl(href: string) {
  const path = publicPath(href);
  if (path?.startsWith('/insights/')) return ORIGIN + path + '/edition.pdf';
  if (path?.startsWith('/opportunities/')) return ORIGIN + path + '/brief.pdf';
  return null;
}
export function isPublicPdf(url: string) {
  return pdfUrl(url.replace(/\/(edition|brief)\.pdf$/, '')) === url;
}
export function validPdf(bytes: Uint8Array) {
  if (bytes.length < 12 || bytes.length > MAX_PDF) return false;
  return String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-' &&
    String.fromCharCode(...bytes.slice(-1024)).includes('%%EOF');
}
export function cityMap(e: Entry) {
  if (e.type !== 'listing' || !e.city || e.kind === 'brand') return null;
  const place = [e.city, e.region, 'India'].filter(Boolean).join(', ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place);
}
export const emptyFilter = { query: '', city: 'all', kind: 'all', asset: 'all', available: false };
export type Filters = typeof emptyFilter;
export function matching(entries: Entry[], f: Filters) {
  return filterEntries(entries, f.query, f.kind, f.city)
    .filter(e => (f.asset === 'all' || e.asset_class === f.asset) && (!f.available || e.listing_is_available));
}
export function filterLabel(f: Filters) {
  const kind = { opportunity: 'Buy & invest', promoter: 'Lease', brand: 'Brand requirements' }[f.kind];
  return [f.query.trim(), kind, f.city !== 'all' && f.city, f.asset !== 'all' && f.asset, f.available && 'Available'].filter(Boolean).join(' · ') || 'All opportunities';
}

export type QuoteLine = { id: string; quantity: string };
export function quoteUrl(lines: QuoteLine[], products: Entry[]) {
  if (!lines.length || new Set(lines.map(l => l.id)).size !== lines.length) return null;
  const rows = ['Please quote for the following items, including GST, freight and delivery time.'];
  for (const line of lines) {
    const item = products.find(p => p.type === 'product' && p.id === line.id);
    if (!item || !/^[1-9][0-9]{0,5}$/.test(line.quantity)) return null;
    const path = publicPath(item.href);
    if (!path?.startsWith('/horeca/products/')) return null;
    rows.push(line.quantity + ' × ' + item.title.replace(/\s+/g, ' ') + ' · ' + (item.sku || path));
  }
  const message = rows.join('\n');
  const url = new URL(ORIGIN + '/contact');
  url.searchParams.set('interest', 'HORECA procurement');
  url.searchParams.set('message', message);
  // Match the contact form's input limit without silently dropping line items.
  return message.length <= 1400 ? canonicalUrl(url.href) : null;
}
export type Preferences = {
  recent: string[]; searches: Filters[]; quote: QuoteLine[]; follow: boolean;
  seen: string[]; lock: boolean;
};
export const defaults: Preferences = { recent: [], searches: [], quote: [], follow: false, seen: [], lock: false };
export function readPreferences(raw: string | null): Preferences {
  if (!raw) return defaults;
  const p = JSON.parse(raw);
  const strings = (v: unknown, n: number) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length <= 220).slice(0, n) : [];
  return {
    recent: strings(p.recent, 6), seen: strings(p.seen, 5000),
    follow: p.follow === true, lock: p.lock === true,
    searches: Array.isArray(p.searches) ? p.searches.filter((x: Filters) => x && typeof x.available === 'boolean' &&
      [x.query,x.asset,x.city,x.kind].every(s => typeof s === 'string' && s.length <= 400)).slice(0, 12) : [],
    quote: Array.isArray(p.quote) ? p.quote.filter((x: QuoteLine) => x && typeof x.id === 'string' &&
      typeof x.quantity === 'string' && /^[0-9]{0,6}$/.test(x.quantity)).slice(0, 25) : [],
  };
}
export function updates(feed: Catalogue, p: Preferences) {
  const matches = new Set(p.searches.flatMap(s => matching(feed.listings, s).filter(e => e.listing_is_available).map(entryKey)));
  return [...(p.follow ? feed.perspectives : []), ...feed.listings.filter(e => matches.has(entryKey(e)))];
}
