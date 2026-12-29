import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { subscribeToUserPosts, fetchUserApplications, type Post } from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { colors } from '../src/theme/colors';

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [appsCount, setAppsCount] = useState(0);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToUserPosts(profile.uid, setPosts);
    void fetchUserApplications(profile.uid).then((a) => setAppsCount(a.length));
    return () => unsub();
  }, [profile?.uid]);

  const totalLikes = posts.reduce((sum, p) => sum + (p.likes?.length || 0), 0);
  const totalComments = posts.reduce((sum, p) => sum + (p.commentsCount || 0), 0);
  const xp = Number(profile?.stardomXP || 0);
  const streak = Number(profile?.streakCount || 0);

  const cards = [
    { label: 'Total Post Likes', val: totalLikes, icon: 'heart', color: colors.rose },
    { label: 'Total Comments', val: totalComments, icon: 'chatbubble', color: colors.cyan },
    { label: 'Published Posts', val: posts.length, icon: 'newspaper', color: colors.brandBright },
    { label: 'Job Applications', val: appsCount, icon: 'briefcase', color: colors.emerald },
    { label: 'Stardom XP', val: xp, icon: 'flash', color: colors.amber },
    { label: 'Current Streak', val: `${streak}d`, icon: 'flame', color: '#fb923c' },
  ] as const;

  const pct = Math.min(100, Math.round((xp / Math.max(200, xp < 200 ? 200 : xp < 500 ? 500 : xp < 1000 ? 1000 : 2000)) * 100));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Insights & Activity</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.rankCard}>
          <View style={styles.rankHead}>
            <Ionicons name="trophy" size={24} color={colors.amber} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rankTitle}>{profile?.stardomRank || 'Explorer'} Tier</Text>
              <Text style={styles.rankSub}>{xp} XP total — keep posting & engaging daily</Text>
            </View>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        </View>

        <View style={styles.grid}>
          {cards.map((c) => (
            <View key={c.label} style={styles.statCard}>
              <View style={[styles.iconBox, { backgroundColor: `${c.color}22` }]}>
                <Ionicons name={c.icon} size={20} color={c.color} />
              </View>
              <Text style={styles.statVal}>{c.val}</Text>
              <Text style={styles.statLbl}>{c.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.tipCard}>
          <Text style={styles.tipTitle}>Growth Snapshot</Text>
          <Text style={styles.tipBody}>
            • Average engagement per post: {posts.length > 0 ? ((totalLikes + totalComments) / posts.length).toFixed(1) : '0.0'} interactions{'\n'}
            • Followers: {profile?.stats?.followers || 0} • Network Connections: {profile?.stats?.connections || 0}{'\n'}
            • Referrals credited: {profile?.referralCount || 0}
          </Text>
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
  rankSub: { color: colors.textMuted, fontSize: 12.5, marginTop: 2 },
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
    gap: 6,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: { color: colors.white, fontSize: 24, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  tipCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  tipTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  tipBody: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 22 },
});
