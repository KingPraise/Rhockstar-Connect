import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_BASE_URL } from '../lib/api';
import { colors } from '../theme/colors';

export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);

  const check = async () => {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 5000);
      await fetch(`${API_BASE_URL}/api/public/stats`, {
        method: 'HEAD',
        signal: controller.signal,
      });
      clearTimeout(t);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    const timer = setInterval(() => void check(), 45000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  if (!offline) return null;

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
      <Ionicons name="cloud-offline-outline" size={16} color={colors.white} />
      <Text style={styles.txt}>You appear to be offline — some live updates may pause.</Text>
      <Pressable onPress={() => void check()} style={styles.retry}>
        <Text style={styles.retryTxt}>Retry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 950,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#be123c',
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  txt: { flex: 1, color: colors.white, fontSize: 12, fontWeight: '700' },
  retry: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)' },
  retryTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
});
