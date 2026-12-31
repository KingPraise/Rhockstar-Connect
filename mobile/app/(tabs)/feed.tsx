import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  fetchAllUsers,
  fetchCommunities,
  fetchJobs,
  fetchUserConnections,
  sendConnectionRequest,
  subscribeToActiveAds,
  subscribeToFeed,
  type Advertisement,
  type Community,
  type JobListing,
  type Post,
} from '../../src/lib/services';
import { useGamificationStore } from '../../src/lib/gamification';
import { getStardomInfo, isVerifiedUser } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { useSmartScrollChrome } from '../../src/store/useChromeStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { PostCard } from '../../src/components/PostCard';
import { ProfileCompletionBanner } from '../../src/components/ProfileCompletionBanner';
import { SponsoredAdCard } from '../../src/components/SponsoredAdCard';
import { SubscriptionBanner } from '../../src/components/SubscriptionBanner';
import { PostSkeletonList } from '../../src/components/Skeleton';
import { colors } from '../../src/theme/colors';

const FEED_CACHE_KEY = 'rhockstar_cached_feed_posts';

const CURATED_TOPICS = [
  { label: '⚽ Football', category: 'Sports' },
  { label: '💼 Jobs & Opportunities', category: 'Career' },
  { label: '💻 Technology', category: 'Tech' },
  { label: '🚗 Automobiles', category: 'Auto' },
  { label: '🎓 Students & Campus', category: 'Education' },
  { label: '❤️ Relationships', category: 'Relationships' },
];

export default function FeedScreen() {
  const { postId } = useLocalSearchParams<{ postId?: string }>();
  const { profile, isGuest } = useAuthStore();
  const { onScroll, showChrome } = useSmartScrollChrome();
  const listRef = useRef<ComponentRef<typeof FlatList<Post>>>(null);
  const scrollYRef = useRef(0);

  const [posts, setPosts] = useState<Post[]>([]);
  const [bufferedPosts, setBufferedPosts] = useState<Post[] | null>(null);
  const [pinnedPost, setPinnedPost] = useState<Post | null>(null);
  const [activeAds, setActiveAds] = useState<Advertisement[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [featuredJobs, setFeaturedJobs] = useState<JobListing[]>([]);
  const setStardomInfoOpen = useGamificationStore((s) => s.setStardomInfoOpen);
  const [suggested, setSuggested] = useState<UserProfile[]>([]);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [limitCount, setLimitCount] = useState(20);

  // Hydrate offline 25-post cache immediately for instant native launch
  useEffect(() => {
    void AsyncStorage.getItem(FEED_CACHE_KEY).then((raw) => {
      if (!raw) return;
      try {
        const cached = JSON.parse(raw) as Post[];
        if (Array.isArray(cached) && cached.length > 0) {
          setPosts((curr) => (curr.length === 0 ? cached : curr));
          setLoading(false);
        }
      } catch {
        // ignore invalid cache
      }
    });
  }, []);

  // Load & pin ?postId=... if absent from initial feed window
  useEffect(() => {
    if (!postId) {
      setPinnedPost(null);
      return;
    }
    void getDoc(doc(db, 'posts', postId))
      .then((snap) => {
        if (snap.exists()) {
          setPinnedPost({ id: snap.id, ...snap.data() } as Post);
        }
      })
      .catch(() => {});
  }, [postId]);

  useEffect(() => {
    const unsub = subscribeToFeed(limitCount, (next) => {
      // Save first 25 posts to offline local cache
      void AsyncStorage.setItem(FEED_CACHE_KEY, JSON.stringify(next.slice(0, 25))).catch(() => {});
      setPosts((prev) => {
        if (
          prev.length > 0 &&
          scrollYRef.current > 240 &&
          next[0]?.id &&
          next[0].id !== prev[0]?.id
        ) {
          setBufferedPosts(next);
          return prev;
        }
        setBufferedPosts(null);
        return next;
      });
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
    void fetchCommunities().then((c) => setCommunities(c.slice(0, 6)));
    void fetchJobs().then((j) =>
      setFeaturedJobs(j.filter((x) => x.status !== 'filled').slice(0, 4))
    );

    if (profile?.uid) {
      void Promise.all([fetchAllUsers(), fetchUserConnections(profile.uid)]).then(
        ([all, conns]) => {
          const blocked = new Set(profile.blockedUsers || []);
          const connectedOrPending = new Set<string>();
          conns.forEach((c) => {
            if (c.status === 'accepted' || c.status === 'pending') {
              connectedOrPending.add(c.fromUserId === profile.uid ? c.toUserId : c.fromUserId);
            }
          });
          setSuggested(
            all
              .filter(
                (u) =>
                  u.uid !== profile.uid &&
                  !blocked.has(u.uid) &&
                  !connectedOrPending.has(u.uid) &&
                  !u.isBanned
              )
              .slice(0, 12)
          );
        }
      );
    }
  }, [profile?.uid]);

  const onRefresh = useCallback(() => {
    showChrome();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(true);
    setBufferedPosts(null);
    setLimitCount((prev) => (prev === 20 ? 21 : 20));
    void fetchCommunities().then((c) => setCommunities(c.slice(0, 6)));
    void fetchJobs().then((j) =>
      setFeaturedJobs(j.filter((x) => x.status !== 'filled').slice(0, 4))
    );
  }, []);

  const handleConnect = async (target: UserProfile) => {
    if (!profile) {
      promptGuestAuth('connect with members');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSentTo((prev) => new Set(prev).add(target.uid));
    const res = await sendConnectionRequest(profile, target.uid);
    if (!res.success && res.error) {
      Alert.alert('Connection', res.error);
    }
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
    onScroll(e);
  };

  const flushBufferedPosts = () => {
    if (!bufferedPosts) return;
    void Haptics.selectionAsync();
    setPosts(bufferedPosts);
    setBufferedPosts(null);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const blockedSet = new Set(profile?.blockedUsers || []);
  const basePosts = posts.filter((p) => !blockedSet.has(p.userId));
  const visiblePosts =
    pinnedPost && !blockedSet.has(pinnedPost.userId)
      ? [pinnedPost, ...basePosts.filter((p) => p.id !== pinnedPost.id)]
      : basePosts;
  const stardom = getStardomInfo(profile?.stardomXP || 0);

  const newBufferedCount = bufferedPosts
    ? Math.max(
        1,
        bufferedPosts.filter((bp) => !posts.some((ep) => ep.id === bp.id)).length
      )
    : 0;

  const renderHubHeader = () => (
    <View style={{ gap: 10 }}>
      {!profile && isGuest && (
        <Pressable
          style={styles.guestBanner}
          onPress={() => router.push('/(auth)/register')}
        >
          <Ionicons name="sparkles" size={16} color={colors.brandBright} />
          <Text style={styles.guestTxt}>
            Viewing as Guest — Tap to create a free account & join in!
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.brandBright} />
        </Pressable>
      )}

      {profile && <SubscriptionBanner />}
      {profile && <ProfileCompletionBanner />}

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

        <Pressable style={styles.searchBar} onPress={() => router.push('/search')}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <Text style={styles.searchTxt}>Search people, jobs, communities...</Text>
        </Pressable>

        {/* Curated Community Topic Chips + Active Channels */}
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
          {CURATED_TOPICS.map((tp) => (
            <Pressable
              key={tp.label}
              style={styles.commChip}
              onPress={() =>
                router.push(
                  `/(tabs)/messages?tab=communities&category=${encodeURIComponent(tp.category)}` as never
                )
              }
            >
              <Text style={styles.commChipTxt}>{tp.label}</Text>
            </Pressable>
          ))}
          {communities.map((cm) => (
            <Pressable
              key={cm.id}
              style={styles.commChip}
              onPress={() => router.push(`/community/${cm.id}`)}
            >
              <Text style={styles.commChipTxt}># {cm.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {profile && (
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
        )}
      </LinearGradient>

      {/* Suggested Connections (Excluding existing & pending connections!) */}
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

      {/* Jobs For You Inline Carousel */}
      {featuredJobs.length > 0 && (
        <View style={styles.suggBox}>
          <View style={styles.subHead}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="briefcase-outline" size={15} color={colors.cyan} />
              <Text style={styles.suggTitle}>Jobs For You</Text>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/jobs')}>
              <Text style={styles.exploreLink}>All Jobs ›</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
            {featuredJobs.map((job) => (
              <Pressable
                key={job.id}
                style={styles.jobMiniCard}
                onPress={() => router.push(`/(tabs)/jobs?jobId=${job.id}` as never)}
              >
                <Text style={styles.jobMiniTitle} numberOfLines={1}>{job.title}</Text>
                <Text style={styles.jobMiniCompany} numberOfLines={1}>
                  {job.company} • {job.location}
                </Text>
                <View style={styles.jobMiniFooter}>
                  <Text style={styles.jobMiniType}>{job.type || 'Full-time'}</Text>
                  {job.salary ? (
                    <Text style={styles.jobMiniSal} numberOfLines={1}>{job.salary}</Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Composer Prompt */}
      <Pressable
        style={({ pressed }) => [styles.composerBar, pressed && { opacity: 0.85 }]}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (!profile) {
            promptGuestAuth('publish a post');
            return;
          }
          router.push('/composer');
        }}
      >
        <Avatar uri={profile?.avatar} name={profile?.fullName || 'Guest'} size={38} />
        <View style={styles.composerPlaceholder}>
          <Text style={styles.composerText} numberOfLines={1}>
            {profile
              ? `Share an update, ${profile.fullName?.split(' ')[0] || 'Rhockstar'}...`
              : 'Sign in to share an update with the community...'}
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

      {newBufferedCount > 0 && (
        <Pressable style={styles.newPostsPill} onPress={flushBufferedPosts}>
          <Ionicons name="arrow-up" size={14} color={colors.white} />
          <Text style={styles.newPostsTxt}>
            {newBufferedCount} new post{newBufferedCount > 1 ? 's' : ''}
          </Text>
        </Pressable>
      )}

      {loading && visiblePosts.length === 0 ? (
        <View style={{ flex: 1, paddingTop: 10 }}>
          <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>{renderHubHeader()}</View>
          <PostSkeletonList />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={renderHubHeader}
          onScroll={handleScroll}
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
  newPostsPill: {
    position: 'absolute',
    top: 106,
    alignSelf: 'center',
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.brand,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 12,
    elevation: 8,
  },
  newPostsTxt: { color: colors.white, fontSize: 12.5, fontWeight: '800' },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  guestTxt: { flex: 1, color: colors.white, fontSize: 12.5, fontWeight: '700' },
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
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  hubPillTxt: { color: colors.brandBright, fontSize: 10.5, fontWeight: '800' },
  hubSub: { color: colors.textSecondary, fontSize: 12.5, lineHeight: 17 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(6,9,22,0.58)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchTxt: { color: colors.textMuted, fontSize: 12.5 },
  subHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  subHeadLbl: { color: colors.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  exploreLink: { color: colors.brandBright, fontSize: 12, fontWeight: '800' },
  commChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.85)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  commChipTxt: { color: colors.white, fontSize: 12, fontWeight: '700' },
  rankStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(6,9,22,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  rankLbl: { fontSize: 11.5, fontWeight: '800' },
  xpTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  xpFill: { height: '100%', borderRadius: 3 },
  xpNum: { color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
  streakMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(245,158,11,0.14)',
  },
  streakTxt: { color: colors.amber, fontSize: 10.5, fontWeight: '800' },
  suggBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 12,
    gap: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggTitle: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  suggCard: {
    width: 224,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 10,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggName: { color: colors.white, fontSize: 12.5, fontWeight: '800', flexShrink: 1 },
  suggRole: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  connBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.brand,
  },
  connBtnTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
  jobMiniCard: {
    width: 215,
    padding: 11,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  jobMiniTitle: { color: colors.white, fontSize: 13, fontWeight: '800' },
  jobMiniCompany: { color: colors.textMuted, fontSize: 11.5 },
  jobMiniFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  jobMiniType: {
    color: colors.cyan,
    fontSize: 10.5,
    fontWeight: '800',
    backgroundColor: colors.cyanSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  jobMiniSal: { color: colors.emerald, fontSize: 11, fontWeight: '800', maxWidth: 110 },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerPlaceholder: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerText: { color: colors.textDim, fontSize: 13 },
  composerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: 64, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.white },
  emptySub: { fontSize: 13, color: colors.textMuted },
});
