import {campaignBriefPath, campaignGreeting} from './campaign-audience.mjs';
import {escapeEmail} from './email-brand.mjs';

export function campaignParagraphs(body) {
  return String(body ?? '')
    .replace(/\r\n?|\u2028/g, '\n')
    .replace(/\u2029/g, '\n\n')
    .split('\n').map(line => line.trim()).join('\n')
    .trim().split(/\n{2,}/).filter(Boolean);
}

const table = 'role="presentation" border="0" cellspacing="0" cellpadding="0"';
const copy = 'margin:0;text-align:left;font:normal 16px/24px Arial,Helvetica,sans-serif;color:#242423;overflow-wrap:anywhere;word-break:break-word';
const lines = value => value.split('\n').map(escapeEmail).join('<br>');

// Put the gap on the table cell. Mail clients apply different defaults to paragraph margins.
function letterRow(content, gap = 12) {
  return '<tr><td valign="top" style="text-align:left;padding:0 0 '+gap+'px">'+content+'</td></tr>';
}

export function campaignLetter(job, origin = 'https://indiagully.com') {
  const paragraphs = campaignParagraphs(job.body);
  const listing = /^View the (property|product|project|retail space|brand requirement): (https:\/\/indiagully\.com\/[a-z0-9/-]+)$/.exec(paragraphs.at(-1) || '');
  if (listing) paragraphs.pop();
  const path = campaignBriefPath(job.listing_id, job.listing_version);
  const brief = path ? new URL(path, origin).href : null;
  const greeting = campaignGreeting(job.recipient_name);
  const signature = 'Warm regards,\nTeam India Gully';
  const action = 'Download the project brief';
  const listingLabel = listing && 'View the '+listing[1];
  const text = [greeting, ...paragraphs, signature, brief && action+': '+brief, listing && listingLabel+': '+listing[2]]
    .filter(Boolean).join('\n\n');
  const rows = [
    letterRow('<img src="https://indiagully.com/logo-dark.png" alt="India Gully — Celebrating Desiness" width="152" height="35" style="display:block;width:152px;height:35px;border:0">', 16),
    letterRow('<h1 style="margin:0;text-align:left;font:normal 24px/30px Georgia,serif;color:#242423;overflow-wrap:anywhere;word-break:break-word">'+escapeEmail(job.subject)+'</h1>', 16),
    ...[greeting,...paragraphs].map(p => letterRow('<p style="'+copy+'">'+lines(p)+'</p>')),
    letterRow('<p style="'+copy+'">Warm regards,<br><strong>Team India Gully</strong></p>', brief || listing ? 16 : 0),
  ];
  if (brief) {
    rows.push(letterRow('<table '+table+'><tr><td bgcolor="#242423" style="padding:10px 16px;background:#242423"><a href="'+escapeEmail(brief)+'" style="color:#fff;font:bold 14px/20px Arial,Helvetica,sans-serif;text-decoration:none">'+action+'</a></td></tr></table>', listing ? 8 : 0));
  }
  if (listing) rows.push(letterRow('<a href="'+escapeEmail(listing[2])+'" style="font:normal 14px/20px Arial,Helvetica,sans-serif;color:#444;text-decoration:underline">'+listingLabel+'</a>', 0));
  const html = '<table '+table+' width="100%" align="center" bgcolor="#ffffff" style="width:100%;max-width:600px;table-layout:fixed;border-collapse:collapse;background:#fff"><tr><td style="padding:20px"><table '+table+' width="100%" style="width:100%;table-layout:fixed;border-collapse:collapse">'+rows.join('')+'</table></td></tr></table>';
  return {html, text, brief, preheader:paragraphs[0]?.slice(0,150) || ''};
}
