import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../src/lib/firebase';
import {
  fetchUserApplications,
  subscribeToUserPosts,
  type JobApplication,
  type Post,
} from '../src/lib/services';
import { getConnectionsCount, getFollowersCount, getProfileViewsCount, timeAgo } from '../src/lib/age';
import { useAuthStore } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { promptPremiumLock } from '../src/components/PremiumLockModal';
import { colors } from '../src/theme/colors';

interface ProfileVisitor {
  viewerUid: string;
  viewerName: string;
  viewerUsername?: string;
  viewerAvatar?: string;
  viewerHeadline?: string;
  viewedAt?: unknown;
}

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [visitors, setVisitors] = useState<ProfileVisitor[]>([]);
  const [commJoinedCount, setCommJoinedCount] = useState(0);
  const [datingLikesCount, setDatingLikesCount] = useState(0);

  const isPaid =
    profile?.role === 'admin' ||
    profile?.subscriptionTier === 'pro' ||
    profile?.subscriptionTier === 'elite';

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserPosts(profile.uid, setPosts);
    void fetchUserApplications(profile.uid).then(setApps);

    void getDocs(
      query(collection(db, 'communities'), where('members', 'array-contains', profile.uid))
    )
      .then((s) => setCommJoinedCount(s.size))
      .catch(() => {});

    void getDocs(
      query(
        collection(db, 'dating_interactions'),
        where('toUserId', '==', profile.uid),
        where('action', '==', 'like')
      )
    )
      .then((s) => setDatingLikesCount(s.size))
      .catch(() => {});

    void getDocs(
      query(collection(db, 'profile_views'), where('targetUid', '==', profile.uid), limit(15))
    )
      .then((s) => {
        const list = s.docs.map((d) => d.data() as ProfileVisitor);
        setVisitors(list);
      })
      .catch(() => {});

    return () => unsub();
  }, [profile?.uid]);

  const totalLikes = posts.reduce((sum, p) => sum + (p.likes?.length || 0), 0);
  const totalComments = posts.reduce((sum, p) => sum + (p.commentsCount || 0), 0);
  const xp = Number(profile?.stardomXP || 0);
  const streak = Number(profile?.streakCount || 0);
  const cvSubmittedCount = apps.filter((a) => Boolean((a as { resumeUrl?: string }).resumeUrl || profile?.resumeUrl)).length;
  const progressedApps = apps.filter(
    (a) => a.status === 'reviewed' || a.status === 'interview' || a.status === 'accepted'
  ).length;
  const successRatePct = apps.length > 0 ? Math.round((progressedApps / apps.length) * 100) : 0;

  const cards = [
    { label: 'Profile Views', val: isPaid ? getProfileViewsCount(profile) : 'Pro', icon: 'eye', color: colors.brandBright },
    { label: 'Post Likes', val: totalLikes, icon: 'heart', color: colors.rose },
    { label: 'Comments', val: totalComments, icon: 'chatbubble', color: colors.cyan },
    { label: 'Job Applications', val: apps.length, icon: 'briefcase', color: colors.emerald },
    { label: 'App Progress Rate', val: `${successRatePct}%`, icon: 'trending-up', color: '#38bdf8' },
    { label: 'CVs Submitted', val: cvSubmittedCount, icon: 'document-text', color: '#a78bfa' },
    { label: 'Communities Joined', val: commJoinedCount, icon: 'people', color: '#34d399' },
    { label: 'Dating Admirers', val: datingLikesCount, icon: 'sparkles', color: '#fb7185' },
  ] as const;

  const pct = Math.min(
    100,
    Math.round((xp / Math.max(200, xp < 200 ? 200 : xp < 500 ? 500 : xp < 1000 ? 1000 : 2000)) * 100)
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Insights & Analytics</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.rankCard}>
          <View style={styles.rankHead}>
            <Ionicons name="trophy" size={24} color={colors.amber} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rankTitle}>{profile?.stardomRank || 'Rookie'} Tier</Text>
              <Text style={styles.rankSub}>
                {xp} XP • {streak}d Streak • {getFollowersCount(profile)} Followers • {getConnectionsCount(profile)} Connections
              </Text>
            </View>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        </View>

        <View style={styles.grid}>
          {cards.map((c) => (
            <Pressable
              key={c.label}
              style={styles.statCard}
              onPress={() => {
                if (c.label === 'Profile Views' && !isPaid) {
                  promptPremiumLock('Who Viewed Your Profile');
                }
              }}
            >
              <View style={[styles.iconBox, { backgroundColor: `${c.color}22` }]}>
                <Ionicons name={c.icon} size={19} color={c.color} />
              </View>
              <Text style={styles.statVal}>{c.val}</Text>
              <Text style={styles.statLbl}>{c.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Recent Profile Visitors (Pro/Elite Gated) */}
        <View style={styles.tipCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.tipTitle}>Recent Profile Visitors</Text>
            {!isPaid && (
              <View style={styles.proPill}>
                <Ionicons name="lock-closed" size={11} color={colors.amber} />
                <Text style={{ color: colors.amber, fontSize: 10.5, fontWeight: '900' }}>PRO / ELITE</Text>
              </View>
            )}
          </View>

          {!isPaid ? (
            <Pressable
              style={styles.lockedVisitors}
              onPress={() =>
                promptPremiumLock(
                  'Recent Profile Visitors',
                  'See exact members and recruiters who viewed your profile with Rhockstar Pro or Elite.'
                )
              }
            >
              <Ionicons name="eye-off-outline" size={26} color={colors.amber} />
              <Text style={{ color: colors.white, fontSize: 14, fontWeight: '800' }}>
                {Math.max(getProfileViewsCount(profile), visitors.length)} profile view(s) recorded
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5, textAlign: 'center' }}>
                Tap to unlock full visitor names, headlines, and timestamps.
              </Text>
            </Pressable>
          ) : visitors.length === 0 ? (
            <Text style={styles.tipBody}>
              No recent profile visitors recorded yet. Share updates on the Feed to boost discovery!
            </Text>
          ) : (
            visitors.map((v) => (
              <Pressable
                key={v.viewerUid}
                style={styles.visitorRow}
                onPress={() => router.push(`/user/${v.viewerUid}`)}
              >
                <Avatar uri={v.viewerAvatar} name={v.viewerName} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.white, fontSize: 13.5, fontWeight: '800' }}>
                    {v.viewerName}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                    {v.viewerHeadline || (v.viewerUsername ? `@${v.viewerUsername}` : 'Member')}
                  </Text>
                </View>
                <Text style={{ color: colors.textDim, fontSize: 11 }}>{timeAgo(v.viewedAt)}</Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 4 },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 14, gap: 14 },
  rankCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    gap: 12,
  },
  rankHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rankTitle: { color: colors.white, fontSize: 18, fontWeight: '900' },
  rankSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.input, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brandBright, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48.3%',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: { color: colors.white, fontSize: 22, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  tipCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  tipTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  tipBody: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.amberSoft,
  },
  lockedVisitors: {
    alignItems: 'center',
    gap: 6,
    padding: 18,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  visitorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
