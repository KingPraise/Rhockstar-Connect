import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { calculateProfileProgress } from '../lib/profileProgress';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

const DISMISS_KEY = 'rhockstar_profile_banner_dismissed_at';

export function ProfileCompletionBanner() {
  const { profile } = useAuthStore();
  const [hidden, setHidden] = useState(true);
  const { percentage, missing } = calculateProfileProgress(profile);

  useEffect(() => {
    if (!profile || percentage >= 85) {
      setHidden(true);
      return;
    }
    void AsyncStorage.getItem(DISMISS_KEY).then((ts) => {
      if (ts && Date.now() - Number(ts) < 24 * 60 * 60 * 1000) {
        setHidden(true);
      } else {
        setHidden(false);
      }
    });
  }, [profile?.uid, percentage]);

  if (hidden || !profile || percentage >= 85) return null;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Ionicons name="sparkles" size={16} color={colors.amber} />
        <Text style={styles.title}>Profile Strength: {percentage}%</Text>
        <Pressable
          onPress={() => {
            setHidden(true);
            void AsyncStorage.setItem(DISMISS_KEY, String(Date.now()));
          }}
          hitSlop={8}
        >
          <Ionicons name="close" size={17} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(8, percentage)}%` }]} />
      </View>
      <Text style={styles.sub} numberOfLines={2}>
        Missing: {missing.slice(0, 3).join(', ')}
      </Text>
      <Pressable style={styles.btn} onPress={() => router.push('/edit-profile')}>
        <Text style={styles.btnTxt}>Complete Profile</Text>
        <Ionicons name="arrow-forward" size={14} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(76,29,149,0.28)',
    borderRadius: 16,
    padding: 13,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { flex: 1, color: colors.white, fontSize: 13.5, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.emerald, borderRadius: 3 },
  sub: { color: colors.textSecondary, fontSize: 12 },
  btn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  btnTxt: { color: colors.white, fontSize: 12, fontWeight: '800' },
});
