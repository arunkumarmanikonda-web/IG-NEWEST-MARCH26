export function directStorageOrigin(projectUrl) {
  try {
    const url = new URL(projectUrl);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const match = /^([a-z0-9-]+)(?:\.storage)?\.supabase\.co$/.exec(url.hostname);
    return match ? 'https://' + match[1] + '.storage.supabase.co' : null;
  } catch {
    return null;
  }
}
