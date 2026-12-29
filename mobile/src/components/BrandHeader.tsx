import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

interface BrandHeaderProps {
  title?: string;
  showCreate?: boolean;
  onPressCreate?: () => void;
  showLogo?: boolean;
}

export function BrandHeader({
  title,
  showCreate = true,
  onPressCreate,
  showLogo = true,
}: BrandHeaderProps) {
  const insets = useSafeAreaInsets();
  const { unreadNotifications, unreadMessages } = useAuthStore();

  const tap = (fn: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fn();
  };

  return (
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
              onPress={() => tap(() => (onPressCreate ? onPressCreate() : router.push('/composer')))}
              accessibilityLabel="Create Post"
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
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
    gap: 10,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  logo: {
    width: 30,
    height: 30,
    borderRadius: 9,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  accent: {
    color: colors.brandBright,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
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
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.93 }],
  },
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
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.white,
  },
});
