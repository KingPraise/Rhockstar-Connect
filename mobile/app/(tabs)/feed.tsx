import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  fetchAllUsers,
  fetchCommunities,
  sendConnectionRequest,
  subscribeToActiveAds,
  subscribeToFeed,
  type Advertisement,
  type Community,
  type Post,
} from '../../src/lib/services';
import { useGamificationStore } from '../../src/lib/gamification';
import { getStardomInfo, isVerifiedUser } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { useSmartScrollChrome } from '../../src/store/useChromeStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { PostCard } from '../../src/components/PostCard';
import { SponsoredAdCard } from '../../src/components/SponsoredAdCard';
import { SubscriptionBanner } from '../../src/components/SubscriptionBanner';
import { PostSkeletonList } from '../../src/components/Skeleton';
import { colors } from '../../src/theme/colors';

export default function FeedScreen() {
  const { profile } = useAuthStore();
  const { onScroll, showChrome } = useSmartScrollChrome();
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeAds, setActiveAds] = useState<Advertisement[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const setStardomInfoOpen = useGamificationStore((s) => s.setStardomInfoOpen);
  const [suggested, setSuggested] = useState<UserProfile[]>([]);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [limitCount, setLimitCount] = useState(20);

  useEffect(() => {
    const unsub = subscribeToFeed(limitCount, (next) => {
      setPosts(next);
      setLoading(false);
      setRefreshing(false);
    });
    const unsubAds = subscribeToActiveAds(setActiveAds);
    return () => {
      unsub();
      unsubAds();
    };
  }, [limitCount]);

  useEffect(() => {
    void fetchCommunities().then((c) => setCommunities(c.slice(0, 8)));
    if (profile?.uid) {
      void fetchAllUsers().then((all) => {
        const blocked = new Set(profile.blockedUsers || []);
        setSuggested(
          all
            .filter((u) => u.uid !== profile.uid && !blocked.has(u.uid) && !u.isBanned)
            .slice(0, 12)
        );
      });
    }
  }, [profile?.uid]);

  const onRefresh = useCallback(() => {
    showChrome();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(true);
    setLimitCount((prev) => (prev === 20 ? 21 : 20));
    void fetchCommunities().then((c) => setCommunities(c.slice(0, 8)));
  }, []);

  const handleConnect = async (target: UserProfile) => {
    if (!profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSentTo((prev) => new Set(prev).add(target.uid));
    const res = await sendConnectionRequest(profile, target.uid);
    if (!res.success && res.error) {
      Alert.alert('Connection', res.error);
    }
  };

  const blockedSet = new Set(profile?.blockedUsers || []);
  const visiblePosts = posts.filter((p) => !blockedSet.has(p.userId));
  const stardom = getStardomInfo(profile?.stardomXP || 0);

  const renderHubHeader = () => (
    <View style={{ gap: 10 }}>
      <SubscriptionBanner />
      {/* Rhockstar Feed Hub Card (Matching PWA Screenshot!) */}
      <LinearGradient colors={['rgba(76,29,149,0.52)', 'rgba(19,28,49,0.94)']} style={styles.hubCard}>
        <View style={styles.hubTitleRow}>
          <Text style={styles.hubTitle}>Rhockstar Feed</Text>
          <View style={styles.hubPill}>
            <Text style={styles.hubPillTxt}>Hub</Text>
          </View>
        </View>
        <Text style={styles.hubSub}>
          Connect with people, join communities, and explore opportunities.
        </Text>

        {/* Search shortcut bar */}
        <Pressable style={styles.searchBar} onPress={() => router.push('/search')}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <Text style={styles.searchTxt}>Search people, jobs, communities...</Text>
        </Pressable>

        {/* Public Communities Horizontal Chips */}
        <View style={styles.subHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="compass-outline" size={14} color={colors.brandBright} />
            <Text style={styles.subHeadLbl}>PUBLIC COMMUNITIES</Text>
          </View>
          <Pressable onPress={() => router.push('/(tabs)/messages?tab=communities' as never)}>
            <Text style={styles.exploreLink}>Explore All ›</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {communities.map((cm) => (
            <Pressable
              key={cm.id}
              style={styles.commChip}
              onPress={() => router.push(`/community/${cm.id}`)}
            >
              <Text style={styles.commChipTxt}>{cm.name}</Text>
            </Pressable>
          ))}
          {communities.length === 0 && (
            <Pressable
              style={styles.commChip}
              onPress={() => router.push('/(tabs)/messages?createCommunity=1' as never)}
            >
              <Text style={styles.commChipTxt}>+ Start a Community</Text>
            </Pressable>
          )}
        </ScrollView>

        {/* Rank & XP Strip (Restored! Tap for Stardom Tier Guide) */}
        <Pressable style={styles.rankStrip} onPress={() => setStardomInfoOpen(true)}>
          <Ionicons name={stardom.current.icon} size={15} color={stardom.current.color} />
          <Text style={[styles.rankLbl, { color: stardom.current.color }]}>
            {stardom.current.rank}
          </Text>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${stardom.pct}%`, backgroundColor: stardom.current.color }]} />
          </View>
          <Text style={styles.xpNum}>{stardom.xp} XP</Text>
          <View style={styles.streakMini}>
            <Ionicons name="flame" size={12} color={colors.amber} />
            <Text style={styles.streakTxt}>{profile?.streakCount || 0}d</Text>
          </View>
        </Pressable>
      </LinearGradient>

      {/* Suggested Connections Horizontal Strip */}
      {suggested.length > 0 && (
        <View style={styles.suggBox}>
          <View style={styles.subHead}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="people-outline" size={15} color={colors.brandBright} />
              <Text style={styles.suggTitle}>Suggested Connections</Text>
            </View>
            <Pressable onPress={() => router.push('/network')}>
              <Text style={styles.exploreLink}>View All</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
            {suggested.map((u) => {
              const requested = sentTo.has(u.uid);
              return (
                <Pressable
                  key={u.uid}
                  style={styles.suggCard}
                  onPress={() => router.push(`/user/${u.uid}`)}
                >
                  <Avatar uri={u.avatar} name={u.fullName} size={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Text style={styles.suggName} numberOfLines={1}>{u.fullName}</Text>
                      {isVerifiedUser(u) && (
                        <Ionicons
                          name="checkmark-circle"
                          size={12}
                          color={u.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                        />
                      )}
                    </View>
                    <Text style={styles.suggRole} numberOfLines={1}>
                      {u.headline || u.accountType || 'Member'}
                    </Text>
                  </View>
                  <Pressable
                    style={[styles.connBtn, requested && { backgroundColor: colors.emeraldSoft }]}
                    onPress={() => !requested && void handleConnect(u)}
                    disabled={requested}
                  >
                    <Ionicons
                      name={requested ? 'checkmark' : 'person-add-outline'}
                      size={13}
                      color={requested ? colors.emerald : colors.white}
                    />
                    <Text style={[styles.connBtnTxt, requested && { color: colors.emerald }]}>
                      {requested ? 'Sent' : 'Connect'}
                    </Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Composer Prompt */}
      <Pressable
        style={({ pressed }) => [styles.composerBar, pressed && { opacity: 0.85 }]}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push('/composer');
        }}
      >
        <Avatar uri={profile?.avatar} name={profile?.fullName || 'You'} size={38} />
        <View style={styles.composerPlaceholder}>
          <Text style={styles.composerText} numberOfLines={1}>
            Share an update, {profile?.fullName?.split(' ')[0] || 'Rhockstar'}...
          </Text>
        </View>
        <View style={styles.composerIcon}>
          <Ionicons name="image-outline" size={19} color={colors.emerald} />
        </View>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <BrandHeader collapsible />

      {loading && visiblePosts.length === 0 ? (
        <View style={{ flex: 1, paddingTop: 10 }}>
          <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>{renderHubHeader()}</View>
          <PostSkeletonList />
        </View>
      ) : (
        <FlatList
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={renderHubHeader}
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.brandBright}
              colors={[colors.brandBright]}
              progressBackgroundColor={colors.surface}
            />
          }
          onEndReached={() => {
            if (posts.length >= limitCount) {
              setLimitCount((c) => c + 15);
            }
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item, index }) => {
            const adToShow =
              activeAds.length > 0 && index > 0 && (index + 1) % 5 === 0
                ? activeAds[Math.floor(index / 5) % activeAds.length]
                : null;
            return (
              <View style={{ gap: 10 }}>
                <PostCard post={item} index={index} />
                {adToShow && <SponsoredAdCard ad={adToShow} />}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="newspaper-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>Your feed is quiet</Text>
              <Text style={styles.emptySub}>Be the first to share an update with the community.</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 92, gap: 10 },
  hubCard: {
    borderRadius: 18,
    padding: 13,
    gap: 9,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  hubTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hubTitle: { color: colors.white, fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  hubPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(168,85,247,0.3)',
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  hubPillTxt: { color: '#e9d5ff', fontSize: 10.5, fontWeight: '800' },
  hubSub: { color: colors.textSecondary, fontSize: 12.5 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(6,9,22,0.55)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 38,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  searchTxt: { color: colors.textMuted, fontSize: 13 },
  subHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subHeadLbl: { color: colors.textSecondary, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  exploreLink: { color: colors.brandBright, fontSize: 11.5, fontWeight: '800' },
  commChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.82)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  commChipTxt: { color: colors.white, fontSize: 12, fontWeight: '700' },
  rankStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(6,9,22,0.48)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rankLbl: { fontSize: 11.5, fontWeight: '800' },
  xpTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  xpFill: { height: '100%', borderRadius: 3 },
  xpNum: { color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
  streakMini: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.amberSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  streakTxt: { color: colors.amber, fontSize: 10, fontWeight: '800' },
  suggBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 11,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggTitle: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  suggCard: {
    width: 240,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.input,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggName: { color: colors.white, fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  suggRole: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  connBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.brand,
  },
  connBtnTxt: { color: colors.white, fontSize: 11, fontWeight: '800' },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerPlaceholder: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerText: { color: colors.textMuted, fontSize: 13 },
  composerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: 64, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center' },
});
