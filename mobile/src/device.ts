import { ARCHIVE, isPublicPdf, shortlistUrl } from './actions';
import type { Entry } from './domain';

// Browser preview follows the same server checks as the website.
export async function exportPdf(url: string) {
  if (!isPublicPdf(url)) throw new Error('Unsupported document');
  window.location.assign(url);
}
export async function verifyDevice(): Promise<boolean> { return false; }
export async function openArchive() { window.location.assign(ARCHIVE); }
export async function openShortlist(entries: Entry[]) {
  const url = shortlistUrl(entries);
  if (!url) throw new Error('Invalid selection');
  window.location.assign(url);
}
