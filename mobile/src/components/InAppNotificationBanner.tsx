import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import {
  markNotificationRead,
  subscribeToNotifications,
  type AppNotification,
} from '../lib/services';
import { resolveNotificationRoute } from '../lib/notifications';
import { useAuthStore } from '../store/useAuthStore';
import { Avatar } from './Avatar';
import { colors } from '../theme/colors';

export function InAppNotificationBanner() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [toast, setToast] = useState<AppNotification | null>(null);
  const initialRef = useRef(true);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;
    initialRef.current = true;
    seenIdsRef.current.clear();

    const unsub = subscribeToNotifications(profile.uid, (items) => {
      if (initialRef.current) {
        items.forEach((n) => seenIdsRef.current.add(n.id));
        initialRef.current = false;
        return;
      }

      const newest = items.find((n) => !n.read && !seenIdsRef.current.has(n.id));
      items.forEach((n) => seenIdsRef.current.add(n.id));
      if (!newest) return;

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setToast(newest);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setToast(null), 4500);
    });

    return () => {
      unsub();
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [profile?.uid]);

  if (!toast) return null;

  const handleTap = () => {
    const target = resolveNotificationRoute({ link: toast.link, url: toast.link });
    void markNotificationRead(toast.id);
    setToast(null);
    router.push(target as never);
  };

  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(200)}
      style={[styles.wrap, { top: insets.top + 8 }]}
    >
      <Pressable style={styles.banner} onPress={handleTap}>
        <Avatar uri={toast.senderAvatar} name={toast.senderName || 'RC'} size={36} borderColor={colors.brand} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{toast.title}</Text>
          <Text style={styles.msg} numberOfLines={2}>{toast.message}</Text>
        </View>
        <Pressable onPress={() => setToast(null)} hitSlop={10}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 900,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15,23,42,0.97)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 14,
  },
  title: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  msg: { color: colors.textSecondary, fontSize: 12, marginTop: 1 },
});
