import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { verifyDevice } from './device';

// Local re-entry only. The server remains responsible for sign-in, permissions
// and expiry. Closing the session remains available if biometrics fail.
export function Guard({ enabled, close, children }: React.PropsWithChildren<{ enabled: boolean; close: () => void }>) {
  const [locked, lock] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    if (!enabled) { lock(false); return; }
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') {
        generation.current++;
        lock(true);
      }
    });
    if (AppState.currentState === 'background') lock(true);
    return () => { generation.current++; sub.remove(); };
  }, [enabled]);
  async function unlock() {
    if (busy.current) return;
    busy.current = true;
    const attempt = generation.current;
    const ok = await verifyDevice().catch(() => false);
    busy.current = false;
    if (attempt === generation.current) {
      lock(!ok);
      setFailed(!ok);
    }
  }
  return <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }} accessibilityElementsHidden={locked} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'} pointerEvents={locked ? 'none' : 'auto'}>{children}</View>
    {locked && <View style={styles.cover} accessibilityViewIsModal>
      <Text style={styles.heading}>Workspace locked</Text>
      {failed && <Text>Try again or close the workspace and sign in again.</Text>}
      <Pressable accessibilityRole="button" onPress={unlock}><Text style={styles.action}>Unlock workspace</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={close}><Text style={styles.action}>Close workspace</Text></Pressable>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, right: 0, left: 0, bottom: 0, padding: 32, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#faf9f5' },
  heading: { color: '#292821', fontSize: 26 },
  action: { fontSize: 16, color: '#6e5621', padding: 14, fontWeight: '600' },
});
