import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { create } from 'zustand';
import { colors } from '../theme/colors';

interface GuestAuthModalState {
  visible: boolean;
  actionLabel: string;
  requireAuth: (actionLabel?: string) => void;
  close: () => void;
}

export const useGuestAuthModalStore = create<GuestAuthModalState>((set) => ({
  visible: false,
  actionLabel: 'interact with members',
  requireAuth: (actionLabel = 'continue') => set({ visible: true, actionLabel }),
  close: () => set({ visible: false }),
}));

export function promptGuestAuth(actionLabel = 'continue') {
  useGuestAuthModalStore.getState().requireAuth(actionLabel);
}

export function AuthRequiredModal() {
  const { visible, actionLabel, close } = useGuestAuthModalStore();
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.iconWrap}>
            <Ionicons name="sparkles" size={26} color={colors.brandBright} />
          </View>
          <Text style={styles.title}>Join Rhockstar Connect</Text>
          <Text style={styles.sub}>
            Sign in or create a free account to {actionLabel}, apply for jobs, message members, and unlock 18+ dating.
          </Text>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              close();
              router.push('/(auth)/register');
            }}
          >
            <Ionicons name="person-add-outline" size={18} color={colors.white} />
            <Text style={styles.primaryTxt}>Create Free Account</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              close();
              router.push('/(auth)/login');
            }}
          >
            <Text style={styles.secondaryTxt}>Sign In</Text>
          </Pressable>
          <Pressable onPress={close} style={{ paddingVertical: 6 }}>
            <Text style={{ color: colors.textDim, fontSize: 12.5, fontWeight: '700' }}>
              Continue Browsing as Guest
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
    borderColor: colors.borderStrong,
    gap: 11,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.white, fontSize: 19, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brand,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 4,
  },
  primaryTxt: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryTxt: { color: colors.white, fontSize: 14, fontWeight: '700' },
});
