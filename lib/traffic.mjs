export const channels = ['Organic search','Paid search','Paid social','Email','Social','Referral','Direct / unknown'];
const sections = new Set(['privacy','terms','data-usage','commerce-terms','cookies','grievances','refunds','shipping','about','careers','contact','get-app','gullu','horeca','insights','leadership','nda','opportunities','our-work','practices','projects','residences','retail-leasing','search','valuation']);
const publicDetail = /^\/(published\/(?:page|faq)|careers|insights|leadership|opportunities|our-work|practices|projects|horeca\/products|horeca\/categories|retail-leasing\/spaces|retail-leasing\/requirements)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function trafficPage(path, verified = false) {
  if (path === '/') return '/';
  if (typeof path !== 'string' || path.length > 220) return null;
  const clean = path.replace(/\/$/,'');
  if (sections.has(clean.slice(1)) && clean.startsWith('/')) return clean;
  const match = publicDetail.exec(clean);
  if (!match) return null;
  // The database independently checks the exact route against public inventory.
  if (verified && !['projects','horeca/categories'].includes(match[1])) return clean;
  if (match[1].startsWith('published/')) return '/';
  return match[1] === 'insights' ? clean : '/'+match[1].split('/')[0];
}

export function trafficChannel(search, referrer) {
  const params = new URLSearchParams(search);
  const medium = (params.get('utm_medium') || '').trim().toLowerCase();
  if (/^paid[-_ ]?social$/.test(medium)) return 'Paid social';
  if (params.has('gclid') || params.has('msclkid') || /^(cpc|ppc|paid[-_ ]?search)$/.test(medium)) return 'Paid search';
  if (/^(email|e-mail|newsletter)$/.test(medium)) return 'Email';
  if (/^(social|social-media|organic_social)$/.test(medium)) return 'Social';
  let host;
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return 'Direct / unknown'; }
  if (/^(?:www\.)?indiagully\.com$/.test(host)) return 'Direct / unknown';
  if (/(^|\.)(google\.(com|co\.in|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|search\.brave\.com)$/.test(host)) return 'Organic search';
  if (/(^|\.)(linkedin\.com|lnkd\.in|instagram\.com|facebook\.com|t\.co|x\.com|whatsapp\.com)$/.test(host)) return 'Social';
  return 'Referral';
}

export function visitSource(previous, channel, now) {
  const continuing = channels.includes(previous?.channel) && Number.isFinite(previous.at) && now >= previous.at && now-previous.at < 1800000;
  return {channel:continuing ? previous.channel : channel, at:now, entry:!continuing};
}

export function contactAction(link, origin) {
  let url;
  try { url = new URL(link,origin); } catch { return null; }
  if (url.protocol === 'tel:') return 'phone';
  if (url.protocol === 'mailto:') return 'email';
  if (url.protocol === 'https:' && ['wa.aisensy.com','wa.me','api.whatsapp.com'].includes(url.hostname)) return 'whatsapp';
  if (url.origin === origin && url.pathname === '/contact') return 'contact';
  return null;
}

export function periodChange(current, previous) {
  if (current == null || previous == null) return 'Comparison unavailable';
  if (!previous) return current ? 'Up from zero' : 'No change';
  const delta = Math.round((current-previous)*100/previous);
  return delta === 0 ? 'No change' : (delta > 0 ? '+' : '')+delta+'%';
}
