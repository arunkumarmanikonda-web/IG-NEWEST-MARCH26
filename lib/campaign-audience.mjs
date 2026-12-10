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

export function greetingName(value) {
  const name = typeof value === 'string' ? value.trim().replace(/ {2,}/g,' ') : '';
  if (!name || name.length > 120 || !/^[\p{L}\p{M}][\p{L}\p{M} .’'\-‐‑]*$/u.test(name)) return '';
  return /^(unknown|n\.?a\.?|client|customer|contact|website customer|registered client|not provided)$/i.test(name) ? '' : name;
}

export function campaignGreeting(value) {
  const name=greetingName(value);
  return name ? 'Dear '+name+',' : 'Hello,';
}

export function directoryGreetingNames(contacts) {
  const names = new Map();
  for (const contact of contacts) {
    const email = contact.email?.trim().toLowerCase(), name = greetingName(contact.name);
    if (!email || !name) continue;
    if (!names.has(email)) names.set(email,name);
    else if (names.get(email)?.toLowerCase() !== name.toLowerCase()) names.set(email,'');
  }
  return names;
}

export function campaignContactDirectory(contacts, accounts) {
  const normalise = row => ({...row,email:row.email.trim().toLowerCase()});
  const crm = contacts.map(normalise), verified = accounts.map(normalise);
  const accountNames = directoryGreetingNames(verified);
  const consistentNames = directoryGreetingNames([...crm,...verified]);
  const crmEmails = new Set(crm.map(row => row.email));
  const choices = [...crm,...verified.filter(row => !crmEmails.has(row.email) || consistentNames.get(row.email)==='')];
  return choices.map(row => ({
    ...row,
    ig_clients:row.ig_clients||{name:row.company||'Registered client',client_type:row.client_type||'Registered client'},
    accountGreeting:accountNames.get(row.email)||'',
    contactGreeting:row.ig_clients ? consistentNames.get(row.email)||'' : accountNames.get(row.email)||'',
    conflictingName:!!row.ig_clients && consistentNames.get(row.email)==='',
  })).sort((a,b)=>(a.name||a.email).localeCompare(b.name||b.email));
}

export function selectedGreetingNames(emails, entered, directory) {
  return Object.fromEntries(emails.map(email => {
    const value = entered?.[email] ?? directory.get(email) ?? '';
    if (value.trim() && !greetingName(value)) throw new Error('Check the greeting name for '+email+'.');
    return [email,greetingName(value)];
  }));
}

export function csvCampaignRecipients(text) {
  const rows = parseCSV(text.replace(/^\uFEFF/, ''));
  const columns = Object.keys(rows[0]);
  const key = columns.find(k => ['email','email address','e-mail'].includes(k));
  if (!key) throw new Error('The CSV needs an email column.');
  const emails = recipientEmails(rows.map(r => r[key]));
  const nameColumn = ['greeting name','greeting_name','first name','first_name','name','full name'].find(k => columns.includes(k));
  const names = {};
  if (nameColumn) for (const row of rows) {
    const email = row[key].trim().toLowerCase(), raw = row[nameColumn].trim();
    if (!raw) continue;
    const name = greetingName(raw);
    if (!name) throw new Error('Check the greeting name for '+email+'.');
    if (names[email] && names[email]!==name) throw new Error('The CSV has two names for '+email+'.');
    names[email]=name;
  }
  return {emails,names};
}

export const csvRecipients = text => csvCampaignRecipients(text).emails;

export function campaignBriefPath(id, version) {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id || '') || !Number.isSafeInteger(version) || version < 1) return null;
  return '/api/listings/' + id + '/brief.pdf?v=' + version;
}
