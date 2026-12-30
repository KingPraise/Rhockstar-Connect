import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

export function SubscriptionBanner() {
  const { profile } = useAuthStore();
  const [dismissed, setDismissed] = useState(false);

  if (!profile || dismissed || !profile.premiumUntil) return null;

  const expiry = new Date(profile.premiumUntil);
  if (Number.isNaN(expiry.getTime())) return null;

  const msLeft = expiry.getTime() - Date.now();
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  const isSubActive =
    (profile.subscriptionTier === 'pro' || profile.subscriptionTier === 'elite') &&
    profile.subscriptionStatus !== 'inactive';

  const isExpired = msLeft <= 0 || (!isSubActive && profile.subscriptionTier === 'free');
  const isExpiringSoon = isSubActive && daysLeft > 0 && daysLeft <= 7;

  if (!isExpired && !isExpiringSoon) return null;

  return (
    <View style={[styles.card, isExpired ? styles.expired : styles.warning]}>
      <Ionicons
        name={isExpired ? 'alert-circle' : 'time-outline'}
        size={20}
        color={isExpired ? colors.rose : colors.amber}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {isExpired
            ? 'Premium Plan Expired'
            : `Premium renews in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
        </Text>
        <Text style={styles.sub}>
          {isExpired
            ? 'Manage or renew your membership anytime on rhockstarconnect.com.'
            : 'Keep your verified badge and boosts active on the web dashboard.'}
        </Text>
      </View>
      <Pressable
        style={styles.btn}
        onPress={() => void Linking.openURL('https://rhockstarconnect.com/premium')}
      >
        <Text style={styles.btnTxt}>Manage</Text>
      </Pressable>
      <Pressable onPress={() => setDismissed(true)} hitSlop={8}>
        <Ionicons name="close" size={16} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  expired: { backgroundColor: 'rgba(136,19,55,0.45)', borderColor: 'rgba(244,63,94,0.45)' },
  warning: { backgroundColor: 'rgba(120,53,15,0.4)', borderColor: 'rgba(245,158,11,0.45)' },
  title: { color: colors.white, fontSize: 13, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 11.5, marginTop: 1 },
  btn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: colors.brand },
  btnTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
});
