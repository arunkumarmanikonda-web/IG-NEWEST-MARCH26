import * as LocalAuthentication from 'expo-local-authentication';
import { File, Paths, Directory } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { ARCHIVE, isPublicPdf, MAX_PDF, shortlistUrl, validPdf } from './actions';
import type { Entry } from './domain';

export async function verifyDevice() {
  if (!await LocalAuthentication.hasHardwareAsync() || !await LocalAuthentication.isEnrolledAsync()) return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Reopen India Gully', cancelLabel: 'Cancel',
    disableDeviceFallback: true, biometricsSecurityLevel: 'strong',
  });
  return result.success;
}

// Keep archived editions in a single browser session through sign-in and download.
// No data-room or member cookies pass to the native download helper.
export async function openArchive() {
  await WebBrowser.openBrowserAsync(ARCHIVE);
}

export async function openShortlist(entries: Entry[]) {
  const url = shortlistUrl(entries);
  if (!url) throw new Error('Invalid selection');
  await WebBrowser.openBrowserAsync(url);
}

let exporting = false;
export async function exportPdf(url: string) {
  if (exporting) return;
  if (!isPublicPdf(url)) throw new Error('Unsupported document');
  exporting = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    if (!await Sharing.isAvailableAsync()) {
      await WebBrowser.openBrowserAsync(url);
      return;
    }
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit', redirect: 'error', headers: { Accept: 'application/pdf' } });
    if (response.status !== 200 || response.redirected || response.url !== url ||
        response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/pdf' ||
        Number(response.headers.get('content-length')) > MAX_PDF) {
      controller.abort();
      throw new Error('Public PDF unavailable');
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Empty document');
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > MAX_PDF) {
        controller.abort();
        throw new Error('Document too large');
      }
      chunks.push(chunk.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    if (!validPdf(bytes)) throw new Error('Invalid document');
    const folder = new Directory(Paths.cache, 'public-briefs');
    folder.create({ idempotent: true });
    // A receiving app can read asynchronously after the Android chooser closes.
    for (const old of folder.list()) {
      if (old instanceof File && old.modificationTime && Date.now() - old.modificationTime > 86400000) old.delete();
    }
    const slug = url.split('/').at(-2)!.slice(0, 100);
    const file = new File(folder, 'India-Gully-' + slug + '-' + Date.now() + '.pdf');
    file.create();
    file.write(bytes);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save or share PDF' });
  } finally {
    clearTimeout(timeout);
    exporting = false;
  }
}
