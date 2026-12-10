import {parseCSV} from './operations-spec.mjs';

export const clientTypes = ['Company','Individual','Investor','Developer','Owner','Operator','Brand / tenant','Adviser','Other'];
export const campaignKinds = ['opportunity','retail_space','retail_requirement','product','project'];

export function recipientEmails(values) {
  const emails = new Set();
  for (const value of values) {
    const email = value.trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^\s<>,;@]+@[^\s<>,;@]+\.[^\s<>,;@]+$/.test(email))
      throw new Error('Enter a valid email address' + (email ? ' for “' + email.slice(0,80) + '”.' : ' on every row.'));
    emails.add(email);
  }
  if (emails.size > 500) throw new Error('A campaign can have up to 500 recipients.');
  return [...emails];
}

export function csvRecipients(text) {
  const rows = parseCSV(text.replace(/^\uFEFF/, ''));
  const key = Object.keys(rows[0]).find(k => ['email','email address','e-mail'].includes(k));
  if (!key) throw new Error('The CSV needs an email column.');
  return recipientEmails(rows.map(r => r[key]));
}

export function campaignBriefPath(id, version) {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id || '') || !Number.isSafeInteger(version) || version < 1) return null;
  return '/api/listings/' + id + '/brief.pdf?v=' + version;
}
