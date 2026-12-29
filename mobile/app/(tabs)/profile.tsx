import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { subscribeToUserPosts, type Post } from '../../src/lib/services';
import { logoutUser } from '../../src/lib/auth';
import { formatLocation } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { PostCard } from '../../src/components/PostCard';
import { colors, gradients } from '../../src/theme/colors';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, unreadNotifications } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserPosts(profile.uid, setPosts);
    return () => unsub();
  }, [profile?.uid]);

  const handleLogout = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Sign Out?', 'Are you sure you want to log out of Rhockstar Connect?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logoutUser();
          router.replace('/welcome');
        },
      },
    ]);
  };

  if (!profile) return null;

  const loc = formatLocation(profile.location);

  const menuItems = [
    {
      label: 'Edit Profile',
      icon: 'create-outline' as const,
      color: colors.brandBright,
      onPress: () => router.push('/edit-profile'),
    },
    {
      label: 'Network & Suggested Members',
      icon: 'people-outline' as const,
      color: colors.emerald,
      onPress: () => router.push('/network'),
    },
    {
      label: 'Dating Profile & Location',
      icon: 'heart-outline' as const,
      color: colors.rose,
      onPress: () => router.push('/dating-setup'),
    },
    {
      label: `Notifications${unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}`,
      icon: 'notifications-outline' as const,
      color: colors.amber,
      onPress: () => router.push('/notifications'),
    },
    ...(profile.accountType === 'employer' || profile.role === 'admin'
      ? [
          {
            label: 'Employer Job Manager',
            icon: 'briefcase-outline' as const,
            color: colors.cyan,
            onPress: () => router.push('/employer'),
          },
        ]
      : []),
    {
      label: 'Settings, Tones & Safety',
      icon: 'settings-outline' as const,
      color: colors.textSecondary,
      onPress: () => router.push('/settings'),
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Cover */}
      <LinearGradient
        colors={['#4c1d95', '#1e1b4b', '#060916']}
        style={[styles.cover, { paddingTop: insets.top + 10 }]}
      >
        <Pressable style={styles.gearBtn} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={20} color={colors.white} />
        </Pressable>
      </LinearGradient>

      {/* Profile Header */}
      <View style={styles.headCard}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarBorder}>
            <Avatar uri={profile.avatar} name={profile.fullName} size={84} />
          </View>
          <Pressable style={styles.editBtn} onPress={() => router.push('/edit-profile')}>
            <Ionicons name="pencil" size={14} color={colors.white} />
            <Text style={styles.editBtnText}>Edit</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={styles.name}>{profile.fullName}</Text>
          {(profile.subscriptionTier === 'pro' || profile.subscriptionTier === 'elite') && (
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={profile.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
            />
          )}
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor:
                profile.subscriptionTier === 'elite'
                  ? colors.amberSoft
                  : profile.subscriptionTier === 'pro'
                    ? colors.cyanSoft
                    : 'rgba(255,255,255,0.08)',
            }}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                color:
                  profile.subscriptionTier === 'elite'
                    ? colors.amber
                    : profile.subscriptionTier === 'pro'
                      ? colors.cyan
                      : colors.textMuted,
                textTransform: 'uppercase',
              }}
            >
              {profile.subscriptionTier || 'Free'} Plan
            </Text>
          </View>
        </View>
        <Text style={styles.handle}>@{profile.username}</Text>

        {Boolean(profile.headline) && <Text style={styles.headline}>{profile.headline}</Text>}
        {Boolean(loc) && (
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.locText}>{loc}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{posts.length}</Text>
            <Text style={styles.statLbl}>Posts</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.stats?.followers || 0}</Text>
            <Text style={styles.statLbl}>Followers</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.stats?.connections || 0}</Text>
            <Text style={styles.statLbl}>Network</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.referralCount || 0}</Text>
            <Text style={styles.statLbl}>Referrals</Text>
          </View>
        </View>
      </View>

      {/* Quick Native Action Menu */}
      <View style={styles.menuCard}>
        {menuItems.map((item, idx) => (
          <Pressable
            key={item.label}
            style={[styles.menuRow, idx > 0 && styles.menuBorder]}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              item.onPress();
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: `${item.color}1e` }]}>
              <Ionicons name={item.icon} size={18} color={item.color} />
            </View>
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
        ))}

        <Pressable style={[styles.menuRow, styles.menuBorder]} onPress={handleLogout}>
          <View style={[styles.menuIcon, { backgroundColor: colors.roseSoft }]}>
            <Ionicons name="log-out-outline" size={18} color={colors.rose} />
          </View>
          <Text style={[styles.menuLabel, { color: colors.rose }]}>Sign Out</Text>
        </Pressable>
      </View>

      {/* Recent Posts */}
      <Text style={styles.sectionTitle}>Your Posts ({posts.length})</Text>
      <View style={{ paddingHorizontal: 14, gap: 12 }}>
        {posts.slice(0, 10).map((p, i) => (
          <PostCard key={p.id} post={p} index={i} />
        ))}
        {posts.length === 0 && (
          <Text style={{ color: colors.textMuted, fontSize: 13.5, textAlign: 'center', paddingVertical: 20 }}>
            You haven&apos;t published any posts yet.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  cover: {
    height: 128,
    paddingHorizontal: 16,
    alignItems: 'flex-end',
  },
  gearBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headCard: {
    marginHorizontal: 14,
    marginTop: -42,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  avatarBorder: {
    borderRadius: 48,
    borderWidth: 4,
    borderColor: colors.card,
    marginTop: -46,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  editBtnText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  name: { color: colors.white, fontSize: 22, fontWeight: '900' },
  handle: { color: colors.brandBright, fontSize: 13.5, fontWeight: '600', marginTop: 2 },
  headline: { color: colors.textSecondary, fontSize: 13.5, marginTop: 6 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  locText: { color: colors.textMuted, fontSize: 12.5 },
  statsRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { color: colors.white, fontSize: 17, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 11, fontWeight: '600', marginTop: 2 },
  menuCard: {
    margin: 14,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { flex: 1, color: colors.white, fontSize: 14.5, fontWeight: '700' },
  sectionTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
    marginHorizontal: 16,
    marginBottom: 10,
    marginTop: 6,
  },
});
