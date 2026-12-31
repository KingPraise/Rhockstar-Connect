import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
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
import {
  formatLocation,
  getConnectionsCount,
  getFollowersCount,
  getProfileViewsCount,
  getStardomInfo,
  isVerifiedUser,
} from '../../src/lib/age';
import { useGamificationStore } from '../../src/lib/gamification';
import { getProfileTheme } from '../../src/lib/profileProgress';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { ImageViewerModal } from '../../src/components/ImageViewerModal';
import { PostCard } from '../../src/components/PostCard';
import { ProfileCompletionBanner } from '../../src/components/ProfileCompletionBanner';
import { SubscriptionBanner } from '../../src/components/SubscriptionBanner';
import { colors } from '../../src/theme/colors';

type OwnTab = 'posts' | 'about' | 'experience' | 'skills' | 'dating' | 'saved';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, unreadNotifications } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [feedTab, setFeedTab] = useState<OwnTab>('posts');
  const [lightboxImgs, setLightboxImgs] = useState<string[] | null>(null);
  const setStardomInfoOpen = useGamificationStore((s) => s.setStardomInfoOpen);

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

  if (!profile) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }]}>
        <Ionicons name="person-circle-outline" size={64} color={colors.brandBright} />
        <Text style={{ color: colors.white, fontSize: 20, fontWeight: '900' }}>Guest Profile</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13.5, textAlign: 'center' }}>
          Sign in or create a free account to build your profile, earn Stardom XP, and connect with members.
        </Text>
        <Pressable
          style={{ backgroundColor: colors.brand, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 14 }}
          onPress={() => promptGuestAuth('create your profile')}
        >
          <Text style={{ color: colors.white, fontWeight: '800', fontSize: 14.5 }}>Sign In / Create Account</Text>
        </Pressable>
      </View>
    );
  }

  const loc = formatLocation(profile.location);
  const followers = getFollowersCount(profile);
  const connections = getConnectionsCount(profile);
  const views = getProfileViewsCount(profile);
  const postsCount = Math.max(posts.length, Number(profile.postsCount || 0), Number(profile.stats?.posts || 0));
  const stardom = getStardomInfo(profile.stardomXP || 0);
  const streak = Number(profile.streakCount || 0);

  const menuItems = [
    ...(profile.role === 'admin'
      ? [
          {
            label: 'Admin Dashboard',
            icon: 'shield-checkmark-outline' as const,
            color: colors.rose,
            onPress: () => router.push('/admin' as never),
          },
        ]
      : []),
    {
      label: 'Edit Profile & Professional Mode',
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

  const theme = getProfileTheme(profile.profileTheme);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 88 }}
      showsVerticalScrollIndicator={false}
    >
      <Pressable
        onPress={() => {
          if (profile.coverImage) setLightboxImgs([profile.coverImage]);
        }}
      >
        <LinearGradient
          colors={theme.colors}
          style={[styles.cover, { paddingTop: insets.top + 10 }]}
        >
          {Boolean(profile.coverImage) && (
            <Image source={{ uri: profile.coverImage }} style={StyleSheet.absoluteFill} contentFit="cover" />
          )}
          <Pressable style={styles.gearBtn} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={20} color={colors.white} />
          </Pressable>
        </LinearGradient>
      </Pressable>

      <View style={styles.headCard}>
        <View style={styles.avatarRow}>
          <Pressable
            style={styles.avatarBorder}
            onPress={() => {
              if (profile.avatar) setLightboxImgs([profile.avatar]);
            }}
          >
            <Avatar uri={profile.avatar} name={profile.fullName} size={78} />
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 7 }}>
            <Pressable
              style={[
                styles.editBtn,
                {
                  backgroundColor: profile.isBoosted ? 'rgba(245,158,11,0.22)' : 'rgba(56,189,248,0.14)',
                  borderColor: profile.isBoosted ? colors.amber : 'rgba(56,189,248,0.35)',
                },
              ]}
              onPress={() => router.push(profile.isBoosted ? '/insights' : ('/premium' as never))}
            >
              <Ionicons name="rocket-outline" size={13} color={profile.isBoosted ? colors.amber : colors.cyan} />
              <Text style={[styles.editBtnText, { color: profile.isBoosted ? colors.amber : colors.cyan }]}>
                {profile.isBoosted ? 'Boosted' : 'Boost'}
              </Text>
            </Pressable>
            <Pressable style={styles.editBtn} onPress={() => router.push('/edit-profile')}>
              <Ionicons name="pencil" size={14} color={colors.white} />
              <Text style={styles.editBtnText}>Edit</Text>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={styles.name}>{profile.fullName}</Text>
          {isVerifiedUser(profile) && (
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
          {profile.isProfessional && (
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.cyanSoft }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: colors.cyan }}>
                PRO MODE
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.handle}>@{profile.username}</Text>

        {Boolean(profile.headline) && <Text style={styles.headline}>{profile.headline}</Text>}
        {Boolean(loc) && (
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.locText}>{loc}</Text>
          </View>
        )}

        {/* Prominent Stardom Rank & XP Card (Tap to view full Tier Guide) */}
        <Pressable style={styles.xpCard} onPress={() => setStardomInfoOpen(true)}>
          <View style={styles.xpTop}>
            <Ionicons name={stardom.current.icon} size={18} color={stardom.current.color} />
            <Text style={[styles.xpRank, { color: stardom.current.color }]}>
              Lv.{stardom.current.level} {stardom.current.rank}
            </Text>
            <Text style={styles.xpVal}>{stardom.xp} XP</Text>
            <View style={styles.streakPill}>
              <Ionicons name="flame" size={12} color={colors.amber} />
              <Text style={styles.streakTxt}>{streak}d</Text>
            </View>
          </View>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${stardom.pct}%`, backgroundColor: stardom.current.color }]} />
          </View>
          <Text style={styles.xpHint}>
            {stardom.next
              ? `${stardom.next.minXP - stardom.xp} XP to reach ${stardom.next.rank}`
              : 'Max Rhockstar rank achieved!'}
          </Text>
        </Pressable>

        {/* Professional Resume Link */}
        {Boolean(profile.resumeUrl) && (
          <Pressable
            style={styles.resumeLink}
            onPress={() => void Linking.openURL(profile.resumeUrl!)}
          >
            <Ionicons name="document-text-outline" size={15} color={colors.cyan} />
            <Text style={{ color: colors.cyan, fontSize: 12.5, fontWeight: '700' }}>
              View Resume / CV
            </Text>
          </Pressable>
        )}

        {/* Fixed Real-Time Counters: Followers, Connections, Posts, Profile Views! */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{followers}</Text>
            <Text style={styles.statLbl}>Followers</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{connections}</Text>
            <Text style={styles.statLbl}>Network</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{postsCount}</Text>
            <Text style={styles.statLbl}>Posts</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: colors.brandBright }]}>{views}</Text>
            <Text style={styles.statLbl}>Views</Text>
          </View>
        </View>
      </View>

      <View style={{ paddingHorizontal: 14, marginTop: 12, gap: 10 }}>
        <SubscriptionBanner />
        <ProfileCompletionBanner />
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingBottom: 10 }}
      >
        {(
          [
            { key: 'posts', label: `Posts (${posts.length})` },
            { key: 'about', label: 'About' },
            { key: 'experience', label: 'Experience' },
            { key: 'skills', label: 'Skills' },
            ...(profile.accountType !== 'employer' ? [{ key: 'dating' as const, label: 'Dating' }] : []),
            { key: 'saved', label: 'Saved' },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.key}
            style={[styles.tabPill, { flex: 0, paddingHorizontal: 14 }, feedTab === t.key && styles.tabPillActive]}
            onPress={() => setFeedTab(t.key)}
          >
            <Text style={[styles.tabText, feedTab === t.key && { color: colors.white }]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {feedTab === 'about' ? (
        <View style={styles.aboutCard}>
          <Text style={styles.aboutH}>About</Text>
          <Text style={styles.aboutP}>{profile.bio || 'No bio added yet. Tap Edit Profile to tell your story.'}</Text>
          {Boolean(profile.relationship) && (
            <>
              <Text style={styles.aboutH}>Relationship Status</Text>
              <Text style={styles.aboutP}>{profile.relationship}</Text>
            </>
          )}
          {profile.accountType === 'employer' &&
            (profile.industry || profile.companySize || profile.foundedYear) && (
              <>
                <Text style={styles.aboutH}>Company Information</Text>
                <Text style={styles.aboutP}>
                  {[
                    profile.industry && `Industry: ${profile.industry}`,
                    profile.companySize && `Team Size: ${profile.companySize}`,
                    profile.foundedYear && `Founded: ${profile.foundedYear}`,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </>
            )}
          {Boolean(profile.education) && (
            <>
              <Text style={styles.aboutH}>Education</Text>
              <Text style={styles.aboutP}>{profile.education}</Text>
            </>
          )}
          {profile.portfolio && profile.portfolio.length > 0 && (
            <>
              <Text style={styles.aboutH}>Portfolio</Text>
              {profile.portfolio.map((link, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => void Linking.openURL(link.startsWith('http') ? link : `https://${link}`)}
                >
                  <Text style={{ color: colors.brandBright, fontSize: 13, fontWeight: '700' }}>
                    🌐 {link}
                  </Text>
                </Pressable>
              ))}
            </>
          )}
          {Boolean(profile.website) && (
            <Pressable onPress={() => void Linking.openURL(profile.website!.startsWith('http') ? profile.website! : `https://${profile.website}`)}>
              <Text style={{ color: colors.cyan, fontSize: 13, fontWeight: '700' }}>🔗 {profile.website}</Text>
            </Pressable>
          )}
          {profile.socialLinks && Object.values(profile.socialLinks).some(Boolean) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {Object.entries(profile.socialLinks)
                .filter(([, url]) => Boolean(url))
                .map(([net, url]) => (
                  <Pressable
                    key={net}
                    style={styles.skillChip}
                    onPress={() => void Linking.openURL(url.startsWith('http') ? url : `https://${url}`)}
                  >
                    <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '700' }}>
                      {net.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
            </View>
          )}
        </View>
      ) : feedTab === 'experience' ? (
        <View style={styles.aboutCard}>
          <Text style={styles.aboutH}>Work Experience</Text>
          {profile.experience && profile.experience.length > 0 ? (
            profile.experience.map((exp, idx) => (
              <View key={exp.id || idx} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Text style={{ color: colors.white, fontSize: 14, fontWeight: '800' }}>{exp.role}</Text>
                <Text style={{ color: colors.brandBright, fontSize: 12.5, fontWeight: '700' }}>
                  {exp.company} • {exp.period}
                </Text>
                {Boolean(exp.description) && <Text style={styles.aboutP}>{exp.description}</Text>}
              </View>
            ))
          ) : (
            <Text style={styles.aboutP}>Add your work history in Edit Profile → Pro Mode.</Text>
          )}
        </View>
      ) : feedTab === 'dating' ? (
        <View style={styles.aboutCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.aboutH}>Dating Profile Preview</Text>
            <Pressable onPress={() => router.push('/dating-setup')}>
              <Text style={{ color: colors.rose, fontSize: 12.5, fontWeight: '800' }}>Configure →</Text>
            </Pressable>
          </View>
          <Text style={styles.aboutP}>
            Status: {profile.datingActive ? 'Active in 18+ Discovery 💖' : 'Paused / Hidden'}
            {profile.datingGoals ? ` • Goal: ${profile.datingGoals}` : ''}
          </Text>
          {profile.datingPhotos && profile.datingPhotos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {profile.datingPhotos.map((u, idx) => (
                <Pressable key={u + idx} onPress={() => setLightboxImgs(profile.datingPhotos!)}>
                  <Image source={{ uri: u }} style={{ width: 110, height: 140, borderRadius: 12 }} contentFit="cover" />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      ) : feedTab === 'skills' ? (
        <View style={styles.aboutCard}>
          <Text style={styles.aboutH}>Skills & Certifications</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {(profile.skills || []).map((s, i) => (
              <View key={i} style={styles.skillChip}>
                <Text style={{ color: colors.white, fontSize: 12, fontWeight: '700' }}>{s}</Text>
              </View>
            ))}
            {(!profile.skills || profile.skills.length === 0) && (
              <Text style={styles.aboutP}>Add your skills in Edit Profile → Pro Mode to boost job match scores.</Text>
            )}
          </View>
          {profile.certifications && profile.certifications.length > 0 && (
            <>
              <Text style={[styles.aboutH, { marginTop: 8 }]}>Certifications</Text>
              <Text style={styles.aboutP}>{profile.certifications.join(' • ')}</Text>
            </>
          )}
        </View>
      ) : (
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
      )}

      <ImageViewerModal
        visible={Boolean(lightboxImgs)}
        images={lightboxImgs || []}
        onClose={() => setLightboxImgs(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  cover: { height: 118, paddingHorizontal: 16, alignItems: 'flex-end' },
  gearBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(15,23,42,0.72)', alignItems: 'center', justifyContent: 'center' },
  headCard: { marginHorizontal: 14, marginTop: -40, backgroundColor: colors.card, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.borderStrong },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  avatarBorder: { borderRadius: 44, borderWidth: 4, borderColor: colors.card, marginTop: -44 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.brandSoft, borderWidth: 1, borderColor: colors.borderBrand },
  editBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '700' },
  name: { color: colors.white, fontSize: 20, fontWeight: '900' },
  handle: { color: colors.brandBright, fontSize: 13, fontWeight: '600', marginTop: 1 },
  headline: { color: colors.textSecondary, fontSize: 13, marginTop: 6 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  locText: { color: colors.textMuted, fontSize: 12 },
  xpCard: {
    marginTop: 12,
    padding: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(6,9,22,0.5)',
    borderWidth: 1,
    borderColor: colors.borderBrand,
    gap: 6,
  },
  xpTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  xpRank: { fontSize: 13, fontWeight: '900', flex: 1 },
  xpVal: { color: colors.white, fontSize: 12, fontWeight: '800' },
  streakPill: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.amberSoft, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  streakTxt: { color: colors.amber, fontSize: 10.5, fontWeight: '800' },
  xpTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  xpFill: { height: '100%', borderRadius: 3 },
  xpHint: { color: colors.textMuted, fontSize: 11 },
  resumeLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  statsRow: { flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { color: colors.white, fontSize: 16, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  menuCard: { margin: 14, backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12 },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  menuIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, color: colors.white, fontSize: 13.5, fontWeight: '700' },
  tabsRow: { flexDirection: 'row', gap: 8, marginHorizontal: 14, marginBottom: 10, marginTop: 2 },
  tabPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tabPillActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  tabText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800' },
  aboutCard: {
    marginHorizontal: 14,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  aboutH: { color: colors.white, fontSize: 14, fontWeight: '800' },
  aboutP: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  skillChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
