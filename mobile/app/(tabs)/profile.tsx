import { useEffect, useState } from 'react';
import {
  Alert,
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
import {
  fetchPostsByIds,
  subscribeToUserPosts,
  type Post,
} from '../../src/lib/services';
import { logoutUser } from '../../src/lib/auth';
import { formatLocation } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { PostCard } from '../../src/components/PostCard';
import { colors } from '../../src/theme/colors';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, unreadNotifications } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [feedTab, setFeedTab] = useState<'posts' | 'saved'>('posts');

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserPosts(profile.uid, setPosts);
    return () => unsub();
  }, [profile?.uid]);

  useEffect(() => {
    if (feedTab === 'saved') {
      void fetchPostsByIds(profile?.savedPosts || []).then(setSavedPosts);
    }
  }, [feedTab, profile?.savedPosts]);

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
  const xp = Number(profile.stardomXP || 0);
  const streak = Number(profile.streakCount || 0);
  const rank = profile.stardomRank || 'Explorer';

  const menuItems = [
    {
      label: 'Edit Profile',
      icon: 'create-outline' as const,
      color: colors.brandBright,
      onPress: () => router.push('/edit-profile'),
    },
    {
      label: 'Referrals & Growth Rewards',
      icon: 'gift-outline' as const,
      color: colors.emerald,
      onPress: () => router.push('/referrals'),
    },
    {
      label: 'My Insights & Analytics',
      icon: 'stats-chart-outline' as const,
      color: colors.cyan,
      onPress: () => router.push('/insights'),
    },
    {
      label: 'Network & Suggested Members',
      icon: 'people-outline' as const,
      color: '#a78bfa',
      onPress: () => router.push('/network'),
    },
    {
      label: 'Companies Directory',
      icon: 'business-outline' as const,
      color: '#38bdf8',
      onPress: () => router.push('/companies'),
    },
    {
      label: 'Career & Dating Resources',
      icon: 'book-outline' as const,
      color: colors.amber,
      onPress: () => router.push('/resources'),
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
            label: 'Employer Job Manager & ATS',
            icon: 'briefcase-outline' as const,
            color: colors.cyan,
            onPress: () => router.push('/employer'),
          },
          {
            label: 'Sponsored Ads Manager',
            icon: 'megaphone-outline' as const,
            color: colors.brandBright,
            onPress: () => router.push('/employer-ads'),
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

  const displayedPosts = feedTab === 'posts' ? posts : savedPosts;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 88 }}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={['#4c1d95', '#1e1b4b', '#060916']}
        style={[styles.cover, { paddingTop: insets.top + 10 }]}
      >
        <Pressable style={styles.gearBtn} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={20} color={colors.white} />
        </Pressable>
      </LinearGradient>

      <View style={styles.headCard}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarBorder}>
            <Avatar uri={profile.avatar} name={profile.fullName} size={78} />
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
              size={17}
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

        {/* Gamification Badges: Stardom Rank + XP + Daily Streak */}
        <View style={styles.badgeStrip}>
          <View style={[styles.gamBadge, { backgroundColor: 'rgba(168,85,247,0.18)', borderColor: colors.borderBrand }]}>
            <Ionicons name="trophy" size={13} color={colors.brandBright} />
            <Text style={[styles.gamBadgeText, { color: colors.brandBright }]}>
              {rank} • {xp} XP
            </Text>
          </View>
          <View style={[styles.gamBadge, { backgroundColor: colors.amberSoft, borderColor: 'rgba(245,158,11,0.4)' }]}>
            <Ionicons name="flame" size={13} color={colors.amber} />
            <Text style={[styles.gamBadgeText, { color: colors.amber }]}>
              {streak}d streak
            </Text>
          </View>
        </View>

        {Boolean(profile.headline) && <Text style={styles.headline}>{profile.headline}</Text>}
        {Boolean(loc) && (
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.locText}>{loc}</Text>
          </View>
        )}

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
              <Ionicons name={item.icon} size={17} color={item.color} />
            </View>
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={17} color={colors.textDim} />
          </Pressable>
        ))}

        <Pressable style={[styles.menuRow, styles.menuBorder]} onPress={handleLogout}>
          <View style={[styles.menuIcon, { backgroundColor: colors.roseSoft }]}>
            <Ionicons name="log-out-outline" size={17} color={colors.rose} />
          </View>
          <Text style={[styles.menuLabel, { color: colors.rose }]}>Sign Out</Text>
        </Pressable>
      </View>

      {/* Posts / Saved Posts Switch */}
      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tabPill, feedTab === 'posts' && styles.tabPillActive]}
          onPress={() => setFeedTab('posts')}
        >
          <Text style={[styles.tabText, feedTab === 'posts' && { color: colors.white }]}>
            Your Posts ({posts.length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabPill, feedTab === 'saved' && styles.tabPillActive]}
          onPress={() => setFeedTab('saved')}
        >
          <Ionicons
            name="bookmark"
            size={13}
            color={feedTab === 'saved' ? colors.white : colors.textMuted}
          />
          <Text style={[styles.tabText, feedTab === 'saved' && { color: colors.white }]}>
            Saved ({profile.savedPosts?.length || 0})
          </Text>
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 14, gap: 10 }}>
        {displayedPosts.slice(0, 12).map((p, i) => (
          <PostCard key={p.id} post={p} index={i} />
        ))}
        {displayedPosts.length === 0 && (
          <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 20 }}>
            {feedTab === 'posts'
              ? "You haven't published any posts yet."
              : 'No saved posts yet. Tap the bookmark icon on any post!'}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  cover: { height: 118, paddingHorizontal: 16, alignItems: 'flex-end' },
  gearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headCard: {
    marginHorizontal: 14,
    marginTop: -40,
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  avatarBorder: { borderRadius: 44, borderWidth: 4, borderColor: colors.card, marginTop: -44 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  editBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '700' },
  name: { color: colors.white, fontSize: 20, fontWeight: '900' },
  handle: { color: colors.brandBright, fontSize: 13, fontWeight: '600', marginTop: 1 },
  badgeStrip: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  gamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  gamBadgeText: { fontSize: 11, fontWeight: '800' },
  headline: { color: colors.textSecondary, fontSize: 13, marginTop: 8 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  locText: { color: colors.textMuted, fontSize: 12 },
  statsRow: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { color: colors.white, fontSize: 16, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  menuCard: {
    margin: 14,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12 },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  menuIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { flex: 1, color: colors.white, fontSize: 13.5, fontWeight: '700' },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 10,
    marginTop: 2,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabPillActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  tabText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '800' },
});
