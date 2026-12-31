import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { addDoc, arrayUnion, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../lib/firebase';
import type { UserProfile } from '../store/useAuthStore';
import { colors } from '../theme/colors';

interface SubExpiredState {
  visible: boolean;
  expiredTier: string;
  open: (tier: string) => void;
  close: () => void;
}

export const useSubscriptionModalStore = create<SubExpiredState>((set) => ({
  visible: false,
  expiredTier: 'Pro',
  open: (expiredTier) => set({ visible: true, expiredTier }),
  close: () => set({ visible: false }),
}));

/**
 * Checks active subscription expiry (`premiumUntil`), auto-downgrades expired plans,
 * triggers SubscriptionExpiredModal, and dispatches 7d/5d/3d/1d countdown reminders.
 */
export async function runSubscriptionLifecycleCheck(profile: UserProfile) {
  if (!profile?.uid || !profile.premiumUntil) return;
  const tier = profile.subscriptionTier;
  if (!tier || tier === 'free') return;

  const expiryMs = new Date(profile.premiumUntil).getTime();
  if (Number.isNaN(expiryMs)) return;

  const now = Date.now();
  const daysLeft = Math.ceil((expiryMs - now) / (1000 * 60 * 60 * 24));
  const remindersSent = ((profile as unknown as { subscriptionRemindersSent?: string[] }).subscriptionRemindersSent) || [];

  if (expiryMs <= now) {
    await updateDoc(doc(db, 'users', profile.uid), {
      subscriptionTier: 'free',
      subscriptionStatus: 'inactive',
    }).catch(() => {});
    useSubscriptionModalStore.getState().open(tier.toUpperCase());
    return;
  }

  for (const milestone of [7, 5, 3, 1]) {
    const key = `${milestone}d_${profile.premiumUntil.slice(0, 10)}`;
    if (daysLeft === milestone && !remindersSent.includes(key)) {
      await updateDoc(doc(db, 'users', profile.uid), {
        subscriptionRemindersSent: arrayUnion(key),
      }).catch(() => {});
      await addDoc(collection(db, 'notifications'), {
        userId: profile.uid,
        type: 'system',
        title: `Membership Expires in ${milestone} Day${milestone > 1 ? 's' : ''}`,
        message: `Your ${tier.toUpperCase()} membership expires soon. Renew anytime to keep your verified perks.`,
        link: '/premium',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      break;
    }
  }
}

export function SubscriptionExpiredModal() {
  const { visible, expiredTier, close } = useSubscriptionModalStore();
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.iconWrap}>
            <Ionicons name="star-outline" size={28} color={colors.amber} />
          </View>
          <Text style={styles.title}>Your {expiredTier} Plan Ended</Text>
          <Text style={styles.sub}>
            Your account has returned to the Free tier. Renew on our website anytime to restore your verified badge, unlimited job applications, and profile visitor insights.
          </Text>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              close();
              router.push('/premium' as never);
            }}
          >
            <Text style={styles.primaryTxt}>View Membership Plans</Text>
          </Pressable>
          <Pressable
            style={styles.webBtn}
            onPress={() => {
              close();
              void Linking.openURL('https://rhockstarconnect.com/premium');
            }}
          >
            <Ionicons name="open-outline" size={16} color={colors.amber} />
            <Text style={styles.webTxt}>Renew on rhockstarconnect.com</Text>
          </Pressable>
          <Pressable onPress={close} style={{ paddingVertical: 6 }}>
            <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '700' }}>Dismiss</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
    gap: 11,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(245,158,11,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.white, fontSize: 19, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  primaryBtn: {
    width: '100%',
    backgroundColor: colors.brand,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryTxt: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  webBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  webTxt: { color: colors.amber, fontSize: 13.5, fontWeight: '800' },
});
