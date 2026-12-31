import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { create } from 'zustand';
import { colors } from '../theme/colors';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastState {
  current: ToastItem | null;
  show: (message: string, kind?: ToastKind) => void;
  dismiss: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  current: null,
  show: (message, kind = 'info') =>
    set({ current: { id: Date.now(), message, kind } }),
  dismiss: () => set({ current: null }),
}));

export function showToast(message: string, kind: ToastKind = 'info') {
  useToastStore.getState().show(message, kind);
}

export function ToastBanner() {
  const insets = useSafeAreaInsets();
  const { current, dismiss } = useToastStore();

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => dismiss(), 3400);
    return () => clearTimeout(t);
  }, [current?.id]);

  if (!current) return null;

  const iconName =
    current.kind === 'success'
      ? 'checkmark-circle'
      : current.kind === 'error'
        ? 'alert-circle'
        : 'information-circle';
  const accent =
    current.kind === 'success'
      ? colors.emerald
      : current.kind === 'error'
        ? colors.rose
        : colors.brandBright;

  return (
    <Animated.View
      key={current.id}
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(180)}
      style={[styles.wrap, { top: insets.top + 8, borderColor: `${accent}66` }]}
    >
      <Ionicons name={iconName} size={20} color={accent} />
      <Text style={styles.msg} numberOfLines={2}>
        {current.message}
      </Text>
      <Pressable onPress={dismiss} hitSlop={10}>
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(15,23,42,0.96)',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  msg: {
    flex: 1,
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
});
