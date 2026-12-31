import { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  blockUser,
  fetchDatingMatchRecords,
  fetchDatingProspects,
  fetchInterestedUsers,
  fetchSharedCommunityNames,
  getOrCreateChat,
  reactivateExpiredMatch,
  recordDatingSwipe,
  updateUserProfile,
  type DatingMatchRecord,
} from '../../src/lib/services';
import {
  calculateAge,
  formatLocation,
  getStardomInfo,
  hasCityAndState,
  isVerifiedUser,
} from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { useSmartScrollChrome } from '../../src/store/useChromeStore';
import { Avatar } from '../../src/components/Avatar';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { BrandHeader } from '../../src/components/BrandHeader';
import { GradientButton } from '../../src/components/GradientButton';
import { promptPremiumLock } from '../../src/components/PremiumLockModal';
import { ReportModal } from '../../src/components/ReportModal';
import { SkeletonBox } from '../../src/components/Skeleton';
import { showToast } from '../../src/components/ToastBanner';
import { VoiceNotePlayer } from '../../src/components/VoiceNotePlayer';
import { colors, gradients } from '../../src/theme/colors';

const { width: W } = Dimensions.get('window');
const CARD_W = (W - 38) / 2;

function getDailySwipeCap(profile: UserProfile | null): number {
  if (!profile) return 5;
  if (
    profile.role === 'admin' ||
    profile.subscriptionTier === 'pro' ||
    profile.subscriptionTier === 'elite'
  ) {
    return 9999;
  }
  const lv = getStardomInfo(profile.stardomXP || 0).current.level;
  if (lv >= 5) return 9999;
  if (lv === 4) return 30;
  if (lv === 3) return 20;
  if (lv === 2) return 15;
  return 10;
}

export default function DatingScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const { onScroll } = useSmartScrollChrome();
  const [tab, setTab] = useState<'discover' | 'interested' | 'matches'>('discover');
  const [viewMode, setViewMode] = useState<'grid' | 'swipe'>('grid');
  const [prospects, setProspects] = useState<UserProfile[]>([]);
  const [interested, setInterested] = useState<UserProfile[]>([]);
  const [matchRecords, setMatchRecords] = useState<DatingMatchRecord[]>([]);
  const [expiredDrawerOpen, setExpiredDrawerOpen] = useState(false);
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [swipesToday, setSwipesToday] = useState(0);
  const [locationFilter, setLocationFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [inspecting, setInspecting] = useState<UserProfile | null>(null);
  const [sharedCircles, setSharedCircles] = useState<string[]>([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [matchBanner, setMatchBanner] = useState<UserProfile | null>(null);
  const [reportTarget, setReportTarget] = useState<UserProfile | null>(null);

  const age = calculateAge(profile?.dob);
  const isUnderage = age !== null && age < 18;
  const hasLocation = hasCityAndState(profile?.location);
  const swipeCap = getDailySwipeCap(profile);

  const todayKey = `rhockstar_swipes_${profile?.uid || 'guest'}_${new Date().toISOString().slice(0, 10)}`;

  useEffect(() => {
    void AsyncStorage.getItem(todayKey).then((v) => {
      setSwipesToday(v ? Number(v) || 0 : 0);
    });
  }, [todayKey]);

  // Show one-time 18+ safety guidelines checklist only once ever per account
  useEffect(() => {
    if (profile && !profile.datingSafetyAccepted && profile.accountType !== 'employer') {
      setSafetyModalOpen(true);
    }
  }, [profile?.uid]);

  const loadData = async () => {
    if (!profile?.uid || isUnderage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [pList, iList, mRecords] = await Promise.all([
      fetchDatingProspects(profile.uid, profile.blockedUsers || [], profile),
      fetchInterestedUsers(profile.uid, profile.blockedUsers || []),
      fetchDatingMatchRecords(profile.uid),
    ]);
    setProspects(pList);
    setInterested(iList);
    setMatchRecords(mRecords);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [profile?.uid]);

  const openInspector = (target: UserProfile) => {
    setPhotoIdx(0);
    setInspecting(target);
    setSharedCircles([]);
    if (profile?.uid) {
      void fetchSharedCommunityNames(profile.uid, target.uid).then(setSharedCircles);
    }
  };

  const handleAction = async (target: UserProfile, action: 'like' | 'pass') => {
    if (!profile) {
      promptGuestAuth('discover 18+ dating matches');
      return;
    }
    if (swipesToday >= swipeCap) {
      promptPremiumLock(
        'Daily Swipe Limit Reached',
        `You've used your ${swipeCap} daily swipes for your current Stardom rank. Upgrade to Pro or Elite (or level up your Stardom XP!) for unlimited swipes.`
      );
      return;
    }

    const nextCount = swipesToday + 1;
    setSwipesToday(nextCount);
    void AsyncStorage.setItem(todayKey, String(nextCount));

    void Haptics.impactAsync(
      action === 'like'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light
    );
    setProspects((prev) => prev.filter((p) => p.uid !== target.uid));
    setInterested((prev) => prev.filter((p) => p.uid !== target.uid));
    setInspecting(null);
    const res = await recordDatingSwipe(profile, target, action);
    if (res.isMatch) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMatchBanner(target);
      setMatchRecords((prev) => [
        {
          matchId: [profile.uid, target.uid].sort().join('_'),
          partner: target,
          createdAtMs: Date.now(),
          hoursLeft: 48,
          isExpired: false,
          hasChatted: false,
        },
        ...prev.filter((m) => m.partner.uid !== target.uid),
      ]);
    }
  };

  const handleMessageMatch = async (partner: UserProfile) => {
    if (!profile) return;
    const chat = await getOrCreateChat(profile.uid, partner.uid);
    setMatchBanner(null);
    router.push(`/chat/${chat.id}`);
  };

  if (!profile) {
    return (
      <View style={styles.root}>
        <BrandHeader title="Dating" showLogo={false} showCreate={false} />
        <View style={styles.gateWrap}>
          <View style={styles.gateCard}>
            <Ionicons name="heart-circle" size={54} color={colors.rose} />
            <Text style={styles.gateTitle}>18+ Verified Dating</Text>
            <Text style={styles.gateDesc}>
              Sign in or create an 18+ account to browse profiles by State & City, listen to 15s Voice Vibe Checks, and match safely.
            </Text>
            <GradientButton
              title="Sign In / Create Account"
              onPress={() => promptGuestAuth('unlock 18+ Dating')}
              colors={gradients.dating}
            />
          </View>
        </View>
      </View>
    );
  }

  if (isUnderage) {
    return (
      <View style={styles.root}>
        <BrandHeader title="Dating" showLogo={false} showCreate={false} />
        <View style={styles.gateWrap}>
          <View style={[styles.gateCard, { borderColor: 'rgba(244,63,94,0.35)' }]}>
            <View style={[styles.gateIcon, { backgroundColor: colors.roseSoft }]}>
              <Ionicons name="shield-checkmark" size={34} color={colors.rose} />
            </View>
            <Text style={styles.gateTitle}>18+ Age Restriction</Text>
            <Text style={styles.gateDesc}>
              Based on your account date of birth, you are under 18. Rhockstar Dating is restricted to adults aged 18+.
            </Text>
            <GradientButton
              title="Back to Home Feed"
              onPress={() => router.replace('/(tabs)/feed')}
              colors={gradients.brand}
            />
          </View>
        </View>
      </View>
    );
  }

  const filteredProspects = prospects.filter((p) => {
    if (!locationFilter.trim()) return true;
    return formatLocation(p.location)
      .toLowerCase()
      .includes(locationFilter.trim().toLowerCase());
  });

  const activeMatches = matchRecords.filter((m) => !m.isExpired);
  const expiredMatches = matchRecords.filter((m) => m.isExpired);
  const topSwipeCard = filteredProspects[0];

  return (
    <View style={styles.root}>
      <BrandHeader title="Dating" showLogo={false} collapsible />

      <View style={styles.topControls}>
        <View style={styles.tabs}>
          {(['discover', 'interested', 'matches'] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Ionicons
                  name={t === 'discover' ? 'flame' : t === 'interested' ? 'sparkles' : 'heart'}
                  size={13}
                  color={active ? colors.white : colors.textMuted}
                />
                <Text style={[styles.tabText, active && { color: colors.white }]} numberOfLines={1}>
                  {t === 'discover'
                    ? 'Discover'
                    : t === 'interested'
                      ? `Likes (${interested.length})`
                      : `Matches (${activeMatches.length})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'discover' && (
          <Pressable
            style={styles.setupBtn}
            onPress={() => setViewMode((v) => (v === 'grid' ? 'swipe' : 'grid'))}
          >
            <Ionicons
              name={viewMode === 'grid' ? 'albums-outline' : 'grid-outline'}
              size={18}
              color={colors.rose}
            />
          </Pressable>
        )}

        <Pressable style={styles.setupBtn} onPress={() => router.push('/dating-setup')}>
          <Ionicons name="options-outline" size={18} color={colors.white} />
        </Pressable>
      </View>

      {tab === 'discover' && (
        <View style={styles.locFilterWrap}>
          <Ionicons name="search" size={15} color={colors.textDim} />
          <TextInput
            style={styles.locFilterInput}
            placeholder="Filter by state or city (e.g. Lagos, Abuja)..."
            placeholderTextColor={colors.textDim}
            value={locationFilter}
            onChangeText={setLocationFilter}
          />
          {swipeCap < 9000 && (
            <Text style={{ color: colors.amber, fontSize: 11, fontWeight: '800' }}>
              {Math.max(0, swipeCap - swipesToday)}/{swipeCap} left
            </Text>
          )}
        </View>
      )}

      {/* Admirer Teaser Banner on Discover */}
      {tab === 'discover' && interested.length > 0 && (
        <Pressable style={styles.admirerBanner} onPress={() => setTab('interested')}>
          <Ionicons name="sparkles" size={16} color={colors.amber} />
          <Text style={styles.admirerTxt}>
            {interested.length} {interested.length === 1 ? 'person likes' : 'people like'} your profile — tap to match instantly!
          </Text>
          <Ionicons name="chevron-forward" size={15} color={colors.amber} />
        </Pressable>
      )}

      {!hasLocation && (
        <Pressable style={styles.locBanner} onPress={() => router.push('/dating-setup')}>
          <Ionicons name="location" size={17} color={colors.amber} />
          <Text style={styles.locText}>
            State & City required to activate your dating profile — tap to set up.
          </Text>
          <Ionicons name="chevron-forward" size={15} color={colors.amber} />
        </Pressable>
      )}

      {loading ? (
        <View style={{ padding: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBox key={i} style={{ width: CARD_W, height: 240, borderRadius: 20 }} />
          ))}
        </View>
      ) : tab === 'discover' && viewMode === 'swipe' ? (
        <View style={{ flex: 1, padding: 16, paddingBottom: insets.bottom + 84 }}>
          {topSwipeCard ? (
            <Pressable style={styles.swipeDeckCard} onPress={() => openInspector(topSwipeCard)}>
              <Image
                source={{
                  uri:
                    topSwipeCard.datingPhotos?.[0] ||
                    topSwipeCard.avatar ||
                    undefined,
                }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(4,6,17,0.94)']}
                style={styles.gridGrad}
              />
              <View style={styles.swipeDeckInfo}>
                <Text style={{ color: colors.white, fontSize: 26, fontWeight: '900' }}>
                  {topSwipeCard.fullName}
                  {calculateAge(topSwipeCard.dob) ? `, ${calculateAge(topSwipeCard.dob)}` : ''}
                </Text>
                {Boolean(formatLocation(topSwipeCard.location)) && (
                  <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>
                    📍 {formatLocation(topSwipeCard.location)}
                  </Text>
                )}
                {Boolean(topSwipeCard.datingGoals) && (
                  <Text style={{ color: '#fda4af', fontSize: 12.5, fontWeight: '800' }}>
                    {topSwipeCard.datingGoals}
                  </Text>
                )}
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
                  <Pressable
                    style={[styles.inspAction, { backgroundColor: 'rgba(15,23,42,0.92)', borderWidth: 1, borderColor: colors.rose }]}
                    onPress={() => void handleAction(topSwipeCard, 'pass')}
                  >
                    <Ionicons name="close" size={24} color={colors.rose} />
                    <Text style={{ color: colors.rose, fontWeight: '800', fontSize: 15 }}>Pass</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.inspAction, { backgroundColor: colors.rose }]}
                    onPress={() => void handleAction(topSwipeCard, 'like')}
                  >
                    <Ionicons name="heart" size={24} color={colors.white} />
                    <Text style={{ color: colors.white, fontWeight: '800', fontSize: 15 }}>Like</Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="heart-dislike-outline" size={48} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No more profiles in Deck</Text>
              <GradientButton title="Refresh" onPress={() => void loadData()} colors={gradients.dating} />
            </View>
          )}
        </View>
      ) : tab === 'discover' ? (
        <FlatList
          key="discover-grid"
          data={filteredProspects}
          numColumns={2}
          keyExtractor={(item) => item.uid}
          onScroll={onScroll}
          scrollEventThrottle={16}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={[styles.gridList, { paddingBottom: insets.bottom + 84 }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const photos =
              item.datingPhotos && item.datingPhotos.length > 0
                ? item.datingPhotos
                : item.avatar
                  ? [item.avatar]
                  : [];
            const loc = formatLocation(item.location);
            const prospectAge = calculateAge(item.dob);
            const hasVoice = Boolean(item.datingIcebreaker?.audioUrl || item.datingVoiceIntro);

            return (
              <Pressable
                style={[styles.gridCard, { width: CARD_W }]}
                onPress={() => openInspector(item)}
              >
                {photos[0] ? (
                  <Image
                    source={{ uri: photos[0] }}
                    style={styles.gridPhoto}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={[styles.gridPhoto, styles.noPhoto]}>
                    <Avatar name={item.fullName} size={56} />
                  </View>
                )}

                <LinearGradient
                  colors={['transparent', 'rgba(4,6,17,0.92)']}
                  style={styles.gridGrad}
                />

                {hasVoice && (
                  <View style={styles.voiceChip}>
                    <Ionicons name="mic" size={11} color={colors.white} />
                    <Text style={styles.voiceTxt}>Vibe</Text>
                  </View>
                )}

                <View style={styles.gridInfo}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Text style={styles.gridName} numberOfLines={1}>
                      {item.fullName}
                      {prospectAge ? `, ${prospectAge}` : ''}
                    </Text>
                    {isVerifiedUser(item) && (
                      <Ionicons name="checkmark-circle" size={12} color={colors.cyan} />
                    )}
                  </View>
                  {Boolean(loc) && (
                    <Text style={styles.gridLoc} numberOfLines={1}>
                      📍 {loc}
                    </Text>
                  )}

                  <View style={styles.gridBtns}>
                    <Pressable
                      style={styles.miniPass}
                      onPress={() => void handleAction(item, 'pass')}
                    >
                      <Ionicons name="close" size={16} color={colors.rose} />
                    </Pressable>
                    <Pressable
                      style={styles.miniLike}
                      onPress={() => void handleAction(item, 'like')}
                    >
                      <Ionicons name="heart" size={16} color={colors.white} />
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="heart-dislike-outline" size={48} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No more profiles right now</Text>
              <Text style={styles.emptySub}>Check back soon or update your dating preferences.</Text>
              <GradientButton
                title="Refresh Profiles"
                onPress={loadData}
                colors={gradients.dating}
                style={{ marginTop: 14, minWidth: 180 }}
              />
            </View>
          }
        />
      ) : tab === 'interested' ? (
        <FlatList
          key="interested-list"
          data={interested}
          keyExtractor={(m) => m.uid}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: insets.bottom + 84 }}
          renderItem={({ item }) => (
            <Pressable
              style={styles.matchRow}
              onPress={() => openInspector(item)}
            >
              <Avatar uri={item.avatar} name={item.fullName} size={50} borderColor={colors.amber} />
              <View style={{ flex: 1 }}>
                <Text style={styles.matchName}>{item.fullName}</Text>
                <Text style={styles.matchSub}>
                  Liked your profile • {formatLocation(item.location) || `@${item.username}`}
                </Text>
              </View>
              <Pressable
                style={[styles.miniPass, { flex: 0, width: 36 }]}
                onPress={() => void handleAction(item, 'pass')}
              >
                <Ionicons name="close" size={16} color={colors.rose} />
              </Pressable>
              <Pressable
                style={[styles.miniLike, { flex: 0, paddingHorizontal: 13 }]}
                onPress={() => void handleAction(item, 'like')}
              >
                <Text style={{ color: colors.white, fontSize: 12, fontWeight: '800' }}>Match</Text>
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="sparkles-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No incoming likes yet</Text>
              <Text style={styles.emptySub}>Add dating photos & a 15s Voice Vibe Check to get more likes!</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          key="matches-list"
          data={activeMatches}
          keyExtractor={(m) => m.matchId}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: insets.bottom + 84 }}
          ListHeaderComponent={
            expiredMatches.length > 0 ? (
              <Pressable
                style={styles.expiredBanner}
                onPress={() => setExpiredDrawerOpen(true)}
              >
                <Ionicons name="time-outline" size={17} color={colors.amber} />
                <Text style={{ flex: 1, color: colors.white, fontSize: 12.5, fontWeight: '800' }}>
                  {expiredMatches.length} Expired Match{expiredMatches.length > 1 ? 'es' : ''} (48h timer) — Tap to reactivate
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.amber} />
              </Pressable>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.matchRow}
              onPress={() => void handleMessageMatch(item.partner)}
            >
              <Avatar uri={item.partner.avatar} name={item.partner.fullName} size={50} borderColor={colors.rose} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.matchName}>{item.partner.fullName}</Text>
                  {isVerifiedUser(item.partner) && (
                    <Ionicons name="checkmark-circle" size={13} color={colors.cyan} />
                  )}
                </View>
                <Text style={styles.matchSub}>
                  {item.hasChatted
                    ? `@${item.partner.username} • Tap to continue chat`
                    : `⏳ ${item.hoursLeft}h left to say hi before match expires`}
                </Text>
              </View>
              <Ionicons name="chatbubble" size={20} color={colors.rose} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No active matches yet</Text>
              <Text style={styles.emptySub}>Browse profiles and tap the heart to match!</Text>
            </View>
          }
        />
      )}

      {/* Expired Matches Reactivation Drawer */}
      <Modal
        visible={expiredDrawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setExpiredDrawerOpen(false)}
      >
        <Pressable style={styles.matchBackdrop} onPress={() => setExpiredDrawerOpen(false)}>
          <Pressable
            style={[styles.matchModal, { maxHeight: '75%' }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={{ color: colors.white, fontSize: 18, fontWeight: '900' }}>
              Expired Matches (48h Anti-Ghosting)
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, textAlign: 'center' }}>
              Reactivate a match in one tap to reset the 48-hour timer and send a first message!
            </Text>
            <ScrollView style={{ width: '100%' }} contentContainerStyle={{ gap: 8 }}>
              {expiredMatches.map((m) => (
                <View key={m.matchId} style={styles.matchRow}>
                  <Avatar uri={m.partner.avatar} name={m.partner.fullName} size={42} />
                  <Text style={[styles.matchName, { flex: 1 }]} numberOfLines={1}>
                    {m.partner.fullName}
                  </Text>
                  <Pressable
                    style={[styles.miniLike, { flex: 0, paddingHorizontal: 12 }]}
                    onPress={async () => {
                      await reactivateExpiredMatch(m.matchId);
                      setMatchRecords((prev) =>
                        prev.map((x) =>
                          x.matchId === m.matchId ? { ...x, isExpired: false, hoursLeft: 48 } : x
                        )
                      );
                      showToast(`Reactivated match with ${m.partner.fullName}!`, 'success');
                      if (expiredMatches.length <= 1) setExpiredDrawerOpen(false);
                    }}
                  >
                    <Text style={{ color: colors.white, fontSize: 11.5, fontWeight: '800' }}>
                      Reactivate
                    </Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* One-Time Persisted 18+ Safety Guidelines Sheet */}
      <Modal visible={safetyModalOpen} transparent animationType="fade">
        <View style={styles.matchBackdrop}>
          <View style={styles.matchModal}>
            <Ionicons name="shield-checkmark" size={38} color={colors.rose} />
            <Text style={{ color: colors.white, fontSize: 19, fontWeight: '900', textAlign: 'center' }}>
              Rhockstar Dating Safety Pledge
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 20 }}>
              • Always meet in busy public venues for first dates and share your plans with a friend.{'\n'}
              • Never send money, crypto, or verification codes to matches.{'\n'}
              • Treat members with respect — use Block & Report anytime.
            </Text>
            <GradientButton
              title="I Understand — Enter Dating"
              colors={gradients.dating}
              style={{ width: '100%' }}
              onPress={async () => {
                setSafetyModalOpen(false);
                if (profile) {
                  setProfile({ ...profile, datingSafetyAccepted: true });
                  await updateUserProfile(profile.uid, { datingSafetyAccepted: true }, profile);
                }
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Fullscreen Profile Inspector */}
      <Modal
        visible={Boolean(inspecting)}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setInspecting(null)}
      >
        {inspecting && (
          <View style={[styles.inspectorRoot, { paddingTop: insets.top }]}>
            <View style={styles.inspectorHeader}>
              <Text style={styles.inspectorTitle} numberOfLines={1}>
                {inspecting.fullName}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  style={styles.inspIconBtn}
                  onPress={() => setReportTarget(inspecting)}
                  accessibilityLabel="Report Profile"
                >
                  <Ionicons name="flag-outline" size={19} color={colors.amber} />
                </Pressable>
                <Pressable
                  style={styles.inspIconBtn}
                  onPress={() => {
                    Alert.alert('Safety Options', undefined, [
                      { text: 'Report Profile', onPress: () => setReportTarget(inspecting) },
                      {
                        text: 'Block User',
                        style: 'destructive',
                        onPress: async () => {
                          await blockUser(profile.uid, inspecting.uid);
                          setProfile({
                            ...profile,
                            blockedUsers: [...(profile.blockedUsers || []), inspecting.uid],
                          });
                          setProspects((p) => p.filter((x) => x.uid !== inspecting.uid));
                          setInspecting(null);
                        },
                      },
                      { text: 'Cancel', style: 'cancel' },
                    ]);
                  }}
                >
                  <Ionicons name="ellipsis-horizontal" size={20} color={colors.white} />
                </Pressable>
                <Pressable style={styles.inspCloseBtn} onPress={() => setInspecting(null)}>
                  <Ionicons name="close" size={22} color={colors.white} />
                </Pressable>
              </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
              {(() => {
                const photos =
                  inspecting.datingPhotos && inspecting.datingPhotos.length > 0
                    ? inspecting.datingPhotos
                    : inspecting.avatar
                      ? [inspecting.avatar]
                      : [];
                return (
                  <View>
                    <FlatList
                      data={photos}
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      keyExtractor={(u, idx) => `${u}-${idx}`}
                      onMomentumScrollEnd={(e) => {
                        setPhotoIdx(Math.round(e.nativeEvent.contentOffset.x / W));
                      }}
                      renderItem={({ item }) => (
                        <Image source={{ uri: item }} style={{ width: W, height: 390 }} contentFit="cover" />
                      )}
                    />
                    {photos.length > 1 && (
                      <View style={styles.inspDots}>
                        {photos.map((_, idx) => (
                          <View key={idx} style={[styles.inspDot, idx === photoIdx && styles.inspDotActive]} />
                        ))}
                      </View>
                    )}
                  </View>
                );
              })()}

              <View style={{ padding: 18, gap: 12 }}>
                <Text style={styles.inspName}>
                  {inspecting.fullName}
                  {calculateAge(inspecting.dob) ? `, ${calculateAge(inspecting.dob)}` : ''}
                </Text>
                {Boolean(formatLocation(inspecting.location)) && (
                  <View style={styles.locRow}>
                    <Ionicons name="location" size={16} color={colors.rose} />
                    <Text style={styles.locLabel}>{formatLocation(inspecting.location)}</Text>
                  </View>
                )}
                {Boolean(inspecting.datingGoals) && (
                  <View style={styles.goalPill}>
                    <Text style={styles.goalText}>{inspecting.datingGoals}</Text>
                  </View>
                )}

                {sharedCircles.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Text style={{ color: colors.emerald, fontSize: 12, fontWeight: '800' }}>
                      🤝 Shared Communities ({sharedCircles.length})
                    </Text>
                    <View style={styles.chips}>
                      {sharedCircles.map((c) => (
                        <View key={c} style={[styles.chip, { borderColor: 'rgba(16,185,129,0.4)' }]}>
                          <Text style={{ color: colors.emerald, fontSize: 12, fontWeight: '700' }}>
                            # {c}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {Boolean(inspecting.bio) && <Text style={styles.inspBio}>{inspecting.bio}</Text>}
                {inspecting.datingPrompts && inspecting.datingPrompts.length > 0 && (
                  <View style={{ gap: 8 }}>
                    {inspecting.datingPrompts.map((pr, idx) => (
                      <View key={idx} style={styles.promptCard}>
                        <Text style={styles.promptQ}>{pr.prompt}</Text>
                        <Text style={styles.promptA}>{pr.answer}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {(inspecting.datingIcebreaker?.audioUrl || inspecting.datingVoiceIntro) && (
                  <VoiceNotePlayer
                    url={inspecting.datingIcebreaker?.audioUrl || inspecting.datingVoiceIntro!}
                    prompt={inspecting.datingIcebreaker?.prompt || 'Voice Vibe Check'}
                  />
                )}
                {inspecting.datingInterests && inspecting.datingInterests.length > 0 && (
                  <View style={styles.chips}>
                    {inspecting.datingInterests.map((int, i) => (
                      <View key={i} style={styles.chip}>
                        <Text style={styles.chipText}>{int}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={[styles.inspFooter, { paddingBottom: insets.bottom + 14 }]}>
              <Pressable
                style={[styles.inspAction, { backgroundColor: colors.card }]}
                onPress={() => void handleAction(inspecting, 'pass')}
              >
                <Ionicons name="close" size={22} color={colors.rose} />
                <Text style={[styles.inspActionText, { color: colors.rose }]}>Pass</Text>
              </Pressable>
              <Pressable
                style={[styles.inspAction, { backgroundColor: colors.rose }]}
                onPress={() => void handleAction(inspecting, 'like')}
              >
                <Ionicons name="heart" size={22} color={colors.white} />
                <Text style={[styles.inspActionText, { color: colors.white }]}>Like</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>

      {/* Match Modal */}
      <Modal visible={Boolean(matchBanner)} transparent animationType="fade">
        {matchBanner && (
          <View style={styles.matchBackdrop}>
            <View style={styles.matchModal}>
              <Ionicons name="heart" size={44} color={colors.rose} />
              <Text style={styles.matchTitle}>It&apos;s a Match!</Text>
              <Text style={styles.matchDesc}>
                You and {matchBanner.fullName} liked each other. Say hi within 48 hours!
              </Text>
              <GradientButton
                title="Send a Message"
                onPress={() => void handleMessageMatch(matchBanner)}
                colors={gradients.dating}
                style={{ width: '100%' }}
              />
              <Pressable onPress={() => setMatchBanner(null)} style={{ paddingVertical: 10 }}>
                <Text style={{ color: colors.textMuted, fontWeight: '700' }}>Keep Browsing</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>

      {reportTarget && (
        <ReportModal
          visible={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetId={reportTarget.uid}
          targetType="dating_profile"
          reporterId={profile.uid}
          targetLabel={reportTarget.fullName}
          targetUserId={reportTarget.uid}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  gateWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  gateCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  gateIcon: { width: 68, height: 68, borderRadius: 22, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  gateTitle: { color: colors.white, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  gateDesc: { color: colors.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  topControls: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  tabs: { flex: 1, flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: colors.border, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, borderRadius: 10 },
  tabBtnActive: { backgroundColor: colors.rose },
  tabText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  setupBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  admirerBanner: {
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  admirerTxt: { flex: 1, color: colors.white, fontSize: 12, fontWeight: '800' },
  expiredBanner: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  locBanner: {
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locText: { flex: 1, color: '#fde68a', fontSize: 12, fontWeight: '700' },
  swipeDeckCard: {
    flex: 1,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    justifyContent: 'flex-end',
  },
  swipeDeckInfo: { padding: 20, gap: 5 },
  gridList: { paddingHorizontal: 14, gap: 10 },
  gridCard: {
    height: 248,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  gridPhoto: { width: '100%', height: '100%' },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  gridGrad: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  voiceChip: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(139,92,246,0.88)',
  },
  voiceTxt: { color: colors.white, fontSize: 10, fontWeight: '800' },
  gridInfo: { position: 'absolute', left: 10, right: 10, bottom: 10, gap: 4 },
  gridName: { color: colors.white, fontSize: 14.5, fontWeight: '900', flexShrink: 1 },
  gridLoc: { color: colors.textSecondary, fontSize: 11 },
  gridBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  miniPass: {
    flex: 1,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniLike: {
    flex: 1,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 18, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center' },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  matchName: { color: colors.white, fontSize: 15, fontWeight: '700' },
  matchSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  inspectorRoot: { flex: 1, backgroundColor: colors.bg },
  inspectorHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  inspectorTitle: { color: colors.white, fontSize: 17, fontWeight: '800', flex: 1, marginRight: 10 },
  inspIconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  inspCloseBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  inspDots: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  inspDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  inspDotActive: { width: 22, backgroundColor: colors.white },
  inspName: { color: colors.white, fontSize: 25, fontWeight: '900' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  locLabel: { color: colors.textSecondary, fontSize: 13.5, fontWeight: '600' },
  goalPill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(244,63,94,0.22)', borderWidth: 1, borderColor: 'rgba(244,63,94,0.45)' },
  goalText: { color: '#fda4af', fontSize: 12, fontWeight: '800' },
  inspBio: { color: colors.textSecondary, fontSize: 14.5, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' },
  inspFooter: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  inspAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 16 },
  inspActionText: { fontSize: 15, fontWeight: '800' },
  matchBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.84)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  matchModal: { width: '100%', backgroundColor: colors.surface, borderRadius: 24, padding: 22, alignItems: 'center', gap: 12, borderWidth: 1, borderColor: 'rgba(244,63,94,0.4)' },
  matchTitle: { color: colors.white, fontSize: 26, fontWeight: '900' },
  matchDesc: { color: colors.textSecondary, fontSize: 14, textAlign: 'center' },
  locFilterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  locFilterInput: { flex: 1, color: colors.white, fontSize: 13 },
  promptCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  promptQ: { color: colors.rose, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  promptA: { color: colors.white, fontSize: 14, lineHeight: 20 },
});
