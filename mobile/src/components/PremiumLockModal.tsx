import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { create } from 'zustand';
import { colors } from '../theme/colors';

interface PremiumLockState {
  visible: boolean;
  featureTitle: string;
  description: string;
  open: (featureTitle: string, description?: string) => void;
  close: () => void;
}

export const usePremiumLockStore = create<PremiumLockState>((set) => ({
  visible: false,
  featureTitle: 'Pro & Elite Feature',
  description:
    'Upgrade to Rhockstar Pro or Elite to unlock verified badges, profile visitor analytics, unlimited job applications, premium network filters, and incognito dating.',
  open: (featureTitle, description) =>
    set({
      visible: true,
      featureTitle,
      description:
        description ||
        'Upgrade to Rhockstar Pro or Elite to unlock verified badges, profile visitor analytics, unlimited job applications, premium network filters, and incognito dating.',
    }),
  close: () => set({ visible: false }),
}));

export function promptPremiumLock(featureTitle: string, description?: string) {
  usePremiumLockStore.getState().open(featureTitle, description);
}

export function PremiumLockModal() {
  const { visible, featureTitle, description, close } = usePremiumLockStore();
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.iconCircle}>
            <Ionicons name="diamond" size={28} color={colors.amber} />
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillTxt}>PRO / ELITE PERK</Text>
          </View>
          <Text style={styles.title}>{featureTitle}</Text>
          <Text style={styles.sub}>{description}</Text>

          <View style={styles.perksBox}>
            {[
              'Verified Cyan (Pro) or Gold (Elite) Badge',
              'See Who Viewed Your Profile & Full Career Insights',
              'Unlimited Job Applications & Featured Role Access',
              'Double-Blind Incognito Dating & Higher Swipe Caps',
            ].map((p) => (
              <View key={p} style={styles.perkRow}>
                <Ionicons name="checkmark-circle" size={16} color={colors.emerald} />
                <Text style={styles.perkTxt}>{p}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              close();
              router.push('/premium' as never);
            }}
          >
            <Text style={styles.primaryTxt}>Compare Pro & Elite Plans</Text>
          </Pressable>

          <Pressable
            style={styles.extBtn}
            onPress={() => {
              close();
              void Linking.openURL('https://rhockstarconnect.com/premium');
            }}
          >
            <Ionicons name="open-outline" size={15} color={colors.amber} />
            <Text style={styles.extTxt}>Upgrade on rhockstarconnect.com</Text>
          </Pressable>

          <Pressable onPress={close} style={{ paddingVertical: 4 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, fontWeight: '700' }}>
              Maybe Later
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    gap: 10,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(245,158,11,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(245,158,11,0.16)',
  },
  pillTxt: { color: colors.amber, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  title: { color: colors.white, fontSize: 19, fontWeight: '900', textAlign: 'center' },
  sub: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  perksBox: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    gap: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkTxt: { flex: 1, color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' },
  primaryBtn: {
    width: '100%',
    backgroundColor: colors.brand,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryTxt: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  extBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  extTxt: { color: colors.amber, fontSize: 13, fontWeight: '800' },
});
