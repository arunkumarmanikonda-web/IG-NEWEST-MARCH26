import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Action, Download } from './Edition';
import type { Entry } from './domain';
import { cityMap, defaults, publicPath, quoteUrl, readPreferences } from './actions';
import type { Preferences, QuoteLine } from './actions';

const storageKey = '@indiagully/tools/v1';
export function usePreferences() {
  const [prefs, set] = useState(defaults);
  const [ready, setReady] = useState(false);
  const current = useRef(defaults);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (active) { current.current = readPreferences(raw); set(current.current); setReady(true); }
    }).catch(() => {
      if (active) Alert.alert('Preferences unavailable', 'Restart the app before making changes. Stored preferences have been preserved.');
    });
    return () => { active = false; };
  }, []);
  const change = useCallback((patch: Partial<Preferences>) => {
    if (!ready) return;
    const next = { ...current.current, ...patch };
    current.current = next;
    set(next);
    queue.current = queue.current.then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next)))
      .catch(() => Alert.alert('Could not save preferences', 'Changes apply only until you close the app.'));
  }, [ready]);
  return { prefs, ready, change };
}

export function Compare({ listings, remove }: { listings: Entry[]; remove: (id: string) => void }) {
  if (!listings.length) return null;
  const fields = [
    ['Location', (e: Entry) => [e.city, e.region].filter(Boolean).join(', ')],
    ['Asset', (e: Entry) => e.asset_class],
    ['Transaction', (e: Entry) => e.transaction_type],
    ['Area', (e: Entry) => [e.area, e.area_unit].filter(Boolean).join(' ')],
    ['Keys', (e: Entry) => e.keys],
    ['Indicative price', (e: Entry) => e.price_label],
    ['Status', (e: Entry) => e.listing_status_text || (e.listing_is_available ? 'Available' : 'Unavailable')],
  ] as const;
  return <View style={s.panel}>
    <Text accessibilityRole="header" style={s.heading}>Compare properties</Text>
    <Text style={s.body}>{listings.length === 1 ? 'Add another property from its brief. Compare up to three.' : 'Swipe across to compare the published terms.'}</Text>
    <ScrollView horizontal>
      <View>
        <View style={s.row}>{listings.map(e => <Text key={e.id} style={[s.cell,s.head]}>{e.title}</Text>)}</View>
        {fields.map(([label, get]) => listings.some(get) && <View key={label} style={s.row}>
          {listings.map(e => <View key={e.id} style={s.cell}><Text style={s.meta}>{label}</Text><Text style={s.body}>{get(e) || '—'}</Text></View>)}
        </View>)}
        <View style={s.row}>{listings.map(e => <View key={e.id} style={s.cell}><Action label="Remove" onPress={() => remove(e.id)} /></View>)}</View>
      </View>
    </ScrollView>
  </View>;
}

export function Quote({ lines, products, update, review, fresh }: {
  lines: QuoteLine[]; products: Entry[]; update: (lines: QuoteLine[]) => void; review: (url: string) => void; fresh: boolean;
}) {
  if (!lines.length) return null;
  const url = quoteUrl(lines, products);
  return <View style={s.panel}>
    <Text accessibilityRole="header" style={s.heading}>Your quotation request</Text>
    {lines.map(line => {
      const item = products.find(x => x.id === line.id);
      return <View key={line.id} style={s.quote}>
        <View style={{ flex: 1 }}>
          <Text style={s.body}>{item?.title || 'Unavailable product'}</Text>
          {!!item?.sku && <Text style={s.meta}>{item.sku}</Text>}
          <Action label="Remove item" onPress={() => update(lines.filter(l => l.id !== line.id))} />
        </View>
        <View><Text style={s.meta}>Quantity</Text>
          <TextInput value={line.quantity} keyboardType="number-pad" maxLength={6} style={s.qty}
            accessibilityLabel={'Quantity for ' + (item?.title || 'unavailable product')}
            onChangeText={v => update(lines.map(l => l.id === line.id ? { ...l, quantity: v.replace(/[^0-9]/g, '') } : l))} />
        </View>
      </View>;
    })}
    <Text accessibilityLiveRegion="polite" style={s.body}>{!fresh ? 'Refresh the catalogue before requesting prices.' :
      !url ? 'Check quantities and remove any unavailable products. If the request is too long, split it into smaller enquiries.' :
      'Review the items and add your delivery details before sending.'}</Text>
    <Action label="Review quotation request" filled disabled={!fresh || !url} onPress={() => url && review(url)} />
    <Action label="Clear request" onPress={() => Alert.alert('Clear quotation request?', 'All items will be removed.', [
      { text: 'Cancel' }, { text: 'Clear', onPress: () => update([]) },
    ])} />
  </View>;
}

export function DetailTools({ entry, quote, compare, chat }: {
  entry: Entry; quote: () => void; compare: () => void; chat: () => void;
}) {
  const map = cityMap(entry);
  return <View style={{ gap: 10, marginVertical: 12 }}>
    {entry.type === 'product' && <Action label="Add to quotation request" filled onPress={quote} />}
    {entry.type === 'listing' && <Action label="Compare properties" onPress={compare} />}
    <Download entry={entry} />
    {map && <Action label="View city on Google Maps" onPress={() => Alert.alert('Open Google Maps?', 'This shows the published location, not an exact property pin.', [
      { text: 'Cancel' }, { text: 'Open map', onPress: () => void Linking.openURL(map).catch(() => Alert.alert('Maps unavailable')) },
    ])} />}
    {entry.type !== 'practice' && publicPath(entry.href) && <Action label="Ask Gullu about this" onPress={chat} />}
  </View>;
}
const s = StyleSheet.create({
  panel: { borderColor: '#dedacf', borderWidth: 1, padding: 14, backgroundColor: 'white', gap: 12, marginVertical: 14, borderRadius: 6 },
  heading: { color: '#292821', fontSize: 24, lineHeight: 30, fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia' },
  body: { color: '#34322c', fontSize: 15, lineHeight: 22 },
  meta: { color: '#745c28', fontSize: 12, marginBottom: 4 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#dedacf' },
  cell: { width: 156, padding: 9, gap: 4 },
  head: { color: '#292821', fontSize: 16, fontWeight: '600', backgroundColor: '#efe9d9' },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: '#dedacf', paddingBottom: 10 },
  qty: { width: 86, color: '#292821', fontSize: 16, borderWidth: 1, borderColor: '#dedacf', padding: 10, minHeight: 46, borderRadius: 4 },
});
