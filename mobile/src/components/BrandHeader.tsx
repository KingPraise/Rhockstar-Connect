import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAuthStore } from '../store/useAuthStore';
import { useChromeStore } from '../store/useChromeStore';
import { promptGuestAuth } from './AuthRequiredModal';
import { colors } from '../theme/colors';

interface BrandHeaderProps {
  title?: string;
  showCreate?: boolean;
  onPressCreate?: () => void;
  showLogo?: boolean;
  collapsible?: boolean;
}

export function BrandHeader({
  title,
  showCreate = true,
  onPressCreate,
  showLogo = true,
  collapsible = false,
}: BrandHeaderProps) {
  const insets = useSafeAreaInsets();
  const { profile, unreadNotifications, unreadMessages } = useAuthStore();
  const hidden = useChromeStore((s) => s.hidden);
  const [createOpen, setCreateOpen] = useState(false);

  const barHeight = insets.top + 54;
  const animProgress = useSharedValue(1);

  useEffect(() => {
    if (!collapsible) {
      animProgress.value = withTiming(1, { duration: 180 });
      return;
    }
    animProgress.value = withTiming(hidden ? 0 : 1, { duration: 220 });
  }, [hidden, collapsible]);

  const animatedStyle = useAnimatedStyle(() => {
    if (!collapsible) return {};
    return {
      height: animProgress.value * barHeight,
      opacity: animProgress.value,
      overflow: 'hidden',
    };
  });

  const tap = (fn: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fn();
  };

  const isEmployer = profile?.accountType === 'employer' || profile?.role === 'admin';

  const createOptions = [
    {
      label: 'Create Regular Post',
      sub: 'Share text, photos, 5-min video, or docs',
      icon: 'create-outline' as const,
      color: colors.brandBright,
      locked: false,
      onPress: () => router.push('/composer'),
    },
    {
      label: 'Upload & Edit Photo',
      sub: 'Pick from gallery with crop, filters & text',
      icon: 'image-outline' as const,
      color: '#34d399',
      locked: false,
      onPress: () => router.push('/composer?mode=photo' as never),
    },
    {
      label: 'Create a Poll',
      sub: 'Ask the community and vote live',
      icon: 'bar-chart-outline' as const,
      color: colors.amber,
      locked: false,
      onPress: () => router.push('/composer?mode=poll' as never),
    },
    {
      label: 'Create Sponsored Advert',
      sub: 'Promote your brand or service on the feed',
      icon: 'megaphone-outline' as const,
      color: colors.rose,
      locked: false,
      onPress: () => router.push('/employer-ads'),
    },
    {
      label: 'Post a Job Vacancy',
      sub: isEmployer ? 'Hire talent & manage applicants in ATS' : 'Employer Account (Tap to upgrade & post)',
      icon: 'briefcase-outline' as const,
      color: colors.cyan,
      locked: !isEmployer,
      onPress: () => router.push('/jobs-post' as never),
    },
    {
      label: 'Create a Community',
      sub: 'Start a public or private topic channel',
      icon: 'people-outline' as const,
      color: colors.emerald,
      locked: false,
      onPress: () => router.push('/(tabs)/messages?createCommunity=1' as never),
    },
  ];

  return (
    <>
      <Animated.View style={[styles.outer, animatedStyle]}>
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
          <View style={styles.row}>
            <Pressable
              style={styles.brandWrap}
              onPress={() => tap(() => router.push('/(tabs)/feed'))}
            >
              {showLogo && (
                <Image
                  source={require('../../assets/logo-mark.png')}
                  style={styles.logo}
                  resizeMode="cover"
                />
              )}
              <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
                {title ? (
                  title
                ) : (
                  <>
                    Rhockstar <Text style={styles.accent}>Connect</Text>
                  </>
                )}
              </Text>
            </Pressable>

            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
                onPress={() => tap(() => router.push('/search'))}
                accessibilityLabel="Search"
              >
                <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
              </Pressable>

              {showCreate && (
                <Pressable
                  style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}
                  onPress={() =>
                    tap(() => {
                      if (!profile) {
                        promptGuestAuth('create posts or communities');
                        return;
                      }
                      if (onPressCreate) onPressCreate();
                      else setCreateOpen(true);
                    })
                  }
                  accessibilityLabel="Create"
                >
                  <Ionicons name="add" size={20} color={colors.white} />
                </Pressable>
              )}

              <Pressable
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
                onPress={() => tap(() => router.push('/(tabs)/messages'))}
                accessibilityLabel="Messages"
              >
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.textSecondary} />
                {unreadMessages > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.brand }]}>
                    <Text style={styles.badgeText}>{unreadMessages > 9 ? '9+' : unreadMessages}</Text>
                  </View>
                )}
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
                onPress={() => tap(() => router.push('/notifications'))}
                accessibilityLabel="Notifications"
              >
                <Ionicons name="notifications-outline" size={18} color={colors.textSecondary} />
                {unreadNotifications > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.rose }]}>
                    <Text style={styles.badgeText}>
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Animated.View>

      {/* Expanded Create Menu Bottom Sheet */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setCreateOpen(false)}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Create on Rhockstar</Text>
            {createOptions.map((opt) => (
              <Pressable
                key={opt.label}
                style={({ pressed }) => [styles.sheetRow, pressed && { opacity: 0.78 }]}
                onPress={() => {
                  setCreateOpen(false);
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  opt.onPress();
                }}
              >
                <View style={[styles.sheetIcon, { backgroundColor: `${opt.color}22` }]}>
                  <Ionicons name={opt.icon} size={20} color={opt.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.sheetLabel}>{opt.label}</Text>
                    {opt.locked && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(245,158,11,0.16)' }}>
                        <Ionicons name="lock-closed" size={10} color={colors.amber} />
                        <Text style={{ color: colors.amber, fontSize: 9.5, fontWeight: '800' }}>EMPLOYER</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.sheetSub}>{opt.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.textDim} />
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.surface },
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  logo: { width: 29, height: 29, borderRadius: 8 },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  accent: { color: colors.brandBright },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  createBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.93 }] },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: { fontSize: 9, fontWeight: '800', color: colors.white },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.72)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'center',
    marginBottom: 8,
  },
  sheetTitle: { color: colors.white, fontSize: 17, fontWeight: '900', marginBottom: 4 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 11,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetLabel: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  sheetSub: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
});
