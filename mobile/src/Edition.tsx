import React, { useState } from 'react';
import { Alert, Image, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import SecureWebsite from './SecureWebsite';
import { formatDate } from './domain';
import type { Entry } from './domain';
import { pdfUrl, publicPath } from './actions';
import { exportPdf, openArchive } from './device';

export function Action({ label, onPress, filled, disabled }: { label: string; onPress: () => void; filled?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
    style={({ pressed }) => [s.action, filled && s.ink, (pressed || disabled) && { opacity: 0.6 }]}>
    <Text style={[s.label, filled && { color: '#fff' }]}>{label}</Text>
  </Pressable>;
}

export function archive() {
  void openArchive().catch(() => Alert.alert('Archive unavailable', 'Please try again when connected.'));
}
export async function shareEntry(entry: Entry) {
  if (!publicPath(entry.href)) return;
  try {
    if (Platform.OS === 'web' && !navigator.share) {
      await Clipboard.setStringAsync(entry.href);
      Alert.alert('Link copied');
    } else {
      await Share.share({ title: entry.title, message: entry.title + '\n' + entry.href });
    }
  } catch { Alert.alert('Could not share', 'Please try again.'); }
}
export function Download({ entry }: { entry: Entry }) {
  const [busy, setBusy] = useState(false);
  const url = pdfUrl(entry.href);
  if (!url) return null;
  const download = async () => {
    setBusy(true);
    try { await exportPdf(url); }
    catch {
      Alert.alert('Could not open the PDF', 'Check your connection. Older editions are available in the signed-in archive.',
        entry.type === 'perspective' ? [{ text: 'Close' }, { text: 'Open archive', onPress: archive }] : [{ text: 'Close' }]);
    } finally { setBusy(false); }
  };
  return <Action label={busy ? 'Preparing PDF…' : 'Save or share PDF'} onPress={download} disabled={busy} />;
}

export function Cover({ entry, saved, onOpen, onSave }: { entry: Entry; saved: boolean; onOpen: () => void; onSave: () => void }) {
  const [failed, setFailed] = useState(false);
  return <View style={s.card}>
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={'Read ' + entry.title} style={s.cover}>
      {entry.image && !failed ? <Image source={{ uri: entry.image }} style={s.image} resizeMode="cover" onError={() => setFailed(true)} accessibilityLabel={entry.image_alt} /> :
        <View style={[s.image, s.fallback]}><Text style={s.monogram}>IG</Text></View>}
      <View style={s.copy}>
        <Text style={s.date}>{entry.published_at ? formatDate(entry.published_at) : 'India Gully'}</Text>
        <Text style={s.title}>{entry.title}</Text>
        <Text style={s.read}>Read edition →</Text>
      </View>
    </Pressable>
    <View style={s.tools}>
      <Download entry={entry} />
      <Pressable accessibilityRole="button" style={s.icon} accessibilityLabel={'Share ' + entry.title} onPress={() => void shareEntry(entry)}><Ionicons name="share-outline" size={22} color="#292821" /></Pressable>
      <Pressable accessibilityRole="button" style={s.icon} accessibilityLabel={(saved ? 'Remove ' : 'Save ') + entry.title} onPress={onSave}><Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={22} color="#292821" /></Pressable>
    </View>
  </View>;
}

// Use the canonical illustrated article so charts, corrections, image crops
// and entitlement checks are identical to the edition on the public site.
export function Reader({ entry, close, backRef }: { entry: Entry; close: () => void; backRef: React.RefObject<(() => void) | null> }) {
  const [url, setUrl] = useState(entry.href);
  return <View style={{ flex: 1, backgroundColor: '#faf9f5' }}>
    <SecureWebsite mode="public" publicUrl={entry.href} onLocation={setUrl} backRef={backRef} onClose={close} />
    {url.split('#')[0] === entry.href && <SafeAreaView edges={['bottom']} style={s.tools}>
      <Download entry={entry} />
      <Action label="Share article" onPress={() => void shareEntry(entry)} />
    </SafeAreaView>}
  </View>;
}
const s = StyleSheet.create({
  action: { minHeight: 44, justifyContent: 'center', borderColor: '#cbbd9f', borderWidth: 1, borderRadius: 4, paddingHorizontal: 13, paddingVertical: 9 },
  ink: { backgroundColor: '#292821', borderColor: '#292821' },
  label: { fontSize: 14, fontWeight: '600', textAlign: 'center', color: '#493b1a' },
  card: { backgroundColor: '#fff', borderColor: '#dedacf', borderWidth: 1, marginBottom: 18, borderRadius: 5, overflow: 'hidden' },
  cover: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 16 },
  image: { width: '35%', aspectRatio: 0.707, backgroundColor: '#efe9d9' },
  fallback: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#292821' },
  monogram: { color: '#e4cc92', fontSize: 34 },
  copy: { flex: 1, gap: 10 },
  title: { fontSize: 21, lineHeight: 27, fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', color: '#292821' },
  date: { color: '#745c28', fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
  read: { fontWeight: '600', color: '#745c28', fontSize: 14 },
  tools: { padding: 10, borderTopWidth: 1, borderColor: '#dedacf', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  icon: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
