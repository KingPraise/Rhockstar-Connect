import { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import {
  blockUser,
  fetchDatingMatches,
  fetchDatingProspects,
  getOrCreateChat,
  recordDatingSwipe,
  updateUserProfile,
} from '../../src/lib/services';
import { calculateAge, formatDobIso, formatLocation, hasCityAndState } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { Avatar } from '../../src/components/Avatar';
import { GradientButton } from '../../src/components/GradientButton';
import { ReportModal } from '../../src/components/ReportModal';
import { SkeletonBox } from '../../src/components/Skeleton';
import { VoiceNotePlayer } from '../../src/components/VoiceNotePlayer';
import { colors, gradients } from '../../src/theme/colors';

const { width: W } = Dimensions.get('window');

export default function DatingScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [tab, setTab] = useState<'discover' | 'matches'>('discover');
  const [prospects, setProspects] = useState<UserProfile[]>([]);
  const [matches, setMatches] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspecting, setInspecting] = useState<UserProfile | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [matchBanner, setMatchBanner] = useState<UserProfile | null>(null);
  const [reportTarget, setReportTarget] = useState<UserProfile | null>(null);

  // Strict DOB verification state when user has no DOB on file
  const [dobInput, setDobInput] = useState(new Date(2000, 0, 1));
  const [showPicker, setShowPicker] = useState(false);
  const [dobPicked, setDobPicked] = useState(false);
  const [savingDob, setSavingDob] = useState(false);

  const age = calculateAge(profile?.dob);
  const isMissingDob = age === null;
  const isUnderage = age !== null && age < 18;
  const hasLocation = hasCityAndState(profile?.location);

  const loadData = async () => {
    if (!profile?.uid || isMissingDob || isUnderage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [pList, mList] = await Promise.all([
      fetchDatingProspects(profile.uid, profile.blockedUsers || []),
      fetchDatingMatches(profile.uid),
    ]);
    setProspects(pList);
    setMatches(mList);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [profile?.uid, profile?.dob]);

  const handleSaveDob = async () => {
    if (!profile?.uid || !dobPicked) return;
    const computedAge = calculateAge(formatDobIso(dobInput));
    if (computedAge === null) return;
    setSavingDob(true);
    const iso = formatDobIso(dobInput);
    const res = await updateUserProfile(profile.uid, { dob: iso });
    setSavingDob(false);
    if (res.success) {
      setProfile({ ...profile, dob: iso });
      if (computedAge < 18) {
        Alert.alert(
          'Age Restricted',
          'Your date of birth indicates you are under 18. Rhockstar Dating is strictly restricted to adults 18+.'
        );
      }
    }
  };

  const handleSwipe = async (target: UserProfile, action: 'like' | 'pass') => {
    if (!profile) return;
    void Haptics.impactAsync(
      action === 'like'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light
    );
    setProspects((prev) => prev.filter((p) => p.uid !== target.uid));
    setInspecting(null);
    const res = await recordDatingSwipe(profile, target, action);
    if (res.isMatch) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMatchBanner(target);
      setMatches((prev) => [target, ...prev.filter((m) => m.uid !== target.uid)]);
    }
  };

  const handleMessageMatch = async (partner: UserProfile) => {
    if (!profile) return;
    const chat = await getOrCreateChat(profile.uid, partner.uid);
    setMatchBanner(null);
    router.push(`/chat/${chat.id}`);
  };

  // 1. STRICT 18+ BLOCK (if real DOB < 18)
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
              Based on the date of birth on your account, you are under 18. Rhockstar Dating is strictly reserved for adults aged 18 and older.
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

  // 2. REAL DATE OF BIRTH VERIFICATION (no honor-system "I confirm" checkbox!)
  if (isMissingDob) {
    return (
      <View style={styles.root}>
        <BrandHeader title="Dating Verification" showLogo={false} showCreate={false} />
        <View style={styles.gateWrap}>
          <Animated.View entering={FadeInDown.duration(320)} style={styles.gateCard}>
            <View style={styles.gateIcon}>
              <Ionicons name="calendar" size={32} color={colors.rose} />
            </View>
            <Text style={styles.gateTitle}>Verify Your Date of Birth</Text>
            <Text style={styles.gateDesc}>
              Unlike a simple checkbox, Rhockstar Dating permanently binds your Date of Birth to your account to protect our 18+ community. You can only enter this once.
            </Text>

            <Pressable style={styles.dobBtn} onPress={() => setShowPicker(true)}>
              <Ionicons name="calendar-outline" size={20} color={colors.brandBright} />
              <Text style={[styles.dobText, !dobPicked && { color: colors.textDim }]}>
                {dobPicked ? formatDobIso(dobInput) : 'Tap to select your Date of Birth'}
              </Text>
            </Pressable>

            {showPicker && (
              <DateTimePicker
                value={dobInput}
                mode="date"
                maximumDate={new Date()}
                minimumDate={new Date(1930, 0, 1)}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, sel) => {
                  setShowPicker(Platform.OS === 'ios');
                  if (sel) {
                    setDobInput(sel);
                    setDobPicked(true);
                  }
                }}
              />
            )}

            <GradientButton
              title="Save Date of Birth & Continue"
              onPress={handleSaveDob}
              loading={savingDob}
              disabled={!dobPicked}
              colors={gradients.dating}
              style={{ width: '100%' }}
            />
          </Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <BrandHeader title="Dating" showLogo={false} showCreate={false} />

      {/* Header bar with tabs & setup */}
      <View style={styles.topControls}>
        <View style={styles.tabs}>
          {(['discover', 'matches'] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Ionicons
                  name={t === 'discover' ? 'flame' : 'heart'}
                  size={15}
                  color={active ? colors.white : colors.textMuted}
                />
                <Text style={[styles.tabText, active && { color: colors.white }]}>
                  {t === 'discover' ? 'Discover' : `Matches (${matches.length})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={styles.setupBtn}
          onPress={() => router.push('/dating-setup')}
        >
          <Ionicons name="options-outline" size={18} color={colors.white} />
        </Pressable>
      </View>

      {/* Compulsory State & City reminder */}
      {!hasLocation && (
        <Pressable style={styles.locBanner} onPress={() => router.push('/dating-setup')}>
          <Ionicons name="location" size={18} color={colors.amber} />
          <Text style={styles.locText}>
            State & City required for Dating — tap to complete your location.
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.amber} />
        </Pressable>
      )}

      {loading ? (
        <View style={{ padding: 14, gap: 14 }}>
          <SkeletonBox style={{ width: '100%', height: 420, borderRadius: 26 }} />
        </View>
      ) : tab === 'discover' ? (
        prospects.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="heart-dislike-outline" size={48} color={colors.textDim} />
            <Text style={styles.emptyTitle}>No more profiles right now</Text>
            <Text style={styles.emptySub}>Check back soon or update your dating profile.</Text>
            <GradientButton
              title="Refresh Profiles"
              onPress={loadData}
              colors={gradients.dating}
              style={{ marginTop: 14, minWidth: 180 }}
            />
          </View>
        ) : (
          <View style={styles.cardStage}>
            {(() => {
              const current = prospects[0];
              const photos =
                current.datingPhotos && current.datingPhotos.length > 0
                  ? current.datingPhotos
                  : current.avatar
                    ? [current.avatar]
                    : [];
              const loc = formatLocation(current.location);
              const prospectAge = calculateAge(current.dob);

              return (
                <Animated.View entering={FadeInUp.duration(260)} key={current.uid} style={styles.swipeCard}>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => {
                      setPhotoIdx(0);
                      setInspecting(current);
                    }}
                  >
                    {photos[0] ? (
                      <Image
                        source={{ uri: photos[0] }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={[StyleSheet.absoluteFill, styles.noPhoto]}>
                        <Avatar name={current.fullName} size={96} />
                      </View>
                    )}

                    <LinearGradient
                      colors={['transparent', 'rgba(4,6,17,0.45)', 'rgba(4,6,17,0.96)']}
                      style={styles.cardGradient}
                    />

                    <View style={styles.cardInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {current.fullName}
                          {prospectAge ? `, ${prospectAge}` : ''}
                        </Text>
                        {(current.subscriptionTier === 'pro' || current.subscriptionTier === 'elite') && (
                          <Ionicons name="checkmark-circle" size={18} color={colors.cyan} />
                        )}
                      </View>

                      {Boolean(loc) && (
                        <View style={styles.locRow}>
                          <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                          <Text style={styles.locLabel}>{loc}</Text>
                        </View>
                      )}

                      {Boolean(current.datingGoals) && (
                        <View style={styles.goalPill}>
                          <Text style={styles.goalText}>{current.datingGoals}</Text>
                        </View>
                      )}
                    </View>
                  </Pressable>

                  {/* Native Pass / Info / Like Controls */}
                  <View style={styles.actionDock}>
                    <Pressable
                      style={[styles.dockBtn, styles.passBtn]}
                      onPress={() => handleSwipe(current, 'pass')}
                    >
                      <Ionicons name="close" size={28} color={colors.rose} />
                    </Pressable>

                    <Pressable
                      style={[styles.dockBtn, styles.infoBtn]}
                      onPress={() => {
                        setPhotoIdx(0);
                        setInspecting(current);
                      }}
                    >
                      <Ionicons name="information-outline" size={22} color={colors.cyan} />
                    </Pressable>

                    <Pressable
                      style={[styles.dockBtn, styles.likeBtn]}
                      onPress={() => handleSwipe(current, 'like')}
                    >
                      <Ionicons name="heart" size={28} color={colors.white} />
                    </Pressable>
                  </View>
                </Animated.View>
              );
            })()}
          </View>
        )
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(m) => m.uid}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => (
            <Pressable style={styles.matchRow} onPress={() => handleMessageMatch(item)}>
              <Avatar uri={item.avatar} name={item.fullName} size={52} borderColor={colors.rose} />
              <View style={{ flex: 1 }}>
                <Text style={styles.matchName}>{item.fullName}</Text>
                <Text style={styles.matchSub}>@{item.username} • Tap to message</Text>
              </View>
              <Ionicons name="chatbubble" size={20} color={colors.rose} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No matches yet</Text>
              <Text style={styles.emptySub}>Keep swiping to spark new connections!</Text>
            </View>
          }
        />
      )}

      {/* Fullscreen Profile Inspector with Unblocked Top-Right X & Swipeable Photos (No Arrows!) */}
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
                  onPress={() => {
                    Alert.alert('Safety Options', undefined, [
                      { text: 'Report Profile', onPress: () => setReportTarget(inspecting) },
                      {
                        text: 'Block User',
                        style: 'destructive',
                        onPress: async () => {
                          if (!profile) return;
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
                        <Image source={{ uri: item }} style={{ width: W, height: 420 }} contentFit="cover" />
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
                  <View style={[styles.goalPill, { alignSelf: 'flex-start' }]}>
                    <Text style={styles.goalText}>{inspecting.datingGoals}</Text>
                  </View>
                )}
                {Boolean(inspecting.bio) && (
                  <Text style={styles.inspBio}>{inspecting.bio}</Text>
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
                onPress={() => handleSwipe(inspecting, 'pass')}
              >
                <Ionicons name="close" size={22} color={colors.rose} />
                <Text style={[styles.inspActionText, { color: colors.rose }]}>Pass</Text>
              </Pressable>
              <Pressable
                style={[styles.inspAction, { backgroundColor: colors.rose }]}
                onPress={() => handleSwipe(inspecting, 'like')}
              >
                <Ionicons name="heart" size={22} color={colors.white} />
                <Text style={[styles.inspActionText, { color: colors.white }]}>Like</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>

      {/* Match Celebration Modal */}
      <Modal visible={Boolean(matchBanner)} transparent animationType="fade">
        {matchBanner && (
          <View style={styles.matchBackdrop}>
            <View style={styles.matchModal}>
              <Ionicons name="heart" size={44} color={colors.rose} />
              <Text style={styles.matchTitle}>It&apos;s a Match!</Text>
              <Text style={styles.matchDesc}>
                You and {matchBanner.fullName} liked each other.
              </Text>
              <GradientButton
                title="Send a Message"
                onPress={() => handleMessageMatch(matchBanner)}
                colors={gradients.dating}
                style={{ width: '100%' }}
              />
              <Pressable onPress={() => setMatchBanner(null)} style={{ paddingVertical: 10 }}>
                <Text style={{ color: colors.textMuted, fontWeight: '700' }}>Keep Swiping</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>

      {profile && reportTarget && (
        <ReportModal
          visible={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetId={reportTarget.uid}
          targetType="dating_profile"
          reporterId={profile.uid}
          targetLabel={reportTarget.fullName}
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
  gateIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: colors.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: { color: colors.white, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  gateDesc: { color: colors.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  dobBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    padding: 15,
  },
  dobText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: colors.rose },
  tabText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  setupBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locBanner: {
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locText: { flex: 1, color: '#fde68a', fontSize: 12, fontWeight: '700' },
  cardStage: { flex: 1, padding: 14, paddingTop: 4 },
  swipeCard: {
    flex: 1,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  cardGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  cardInfo: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 92,
    gap: 6,
  },
  cardName: { color: colors.white, fontSize: 27, fontWeight: '900', letterSpacing: -0.4 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  locLabel: { color: colors.textSecondary, fontSize: 13.5, fontWeight: '600' },
  goalPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(244,63,94,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.45)',
    marginTop: 4,
  },
  goalText: { color: '#fda4af', fontSize: 12, fontWeight: '800' },
  actionDock: {
    position: 'absolute',
    bottom: 18,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  dockBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 10,
  },
  passBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderWidth: 1.5,
    borderColor: 'rgba(244,63,94,0.4)',
  },
  infoBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.4)',
  },
  likeBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.rose,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 18, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center' },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  matchName: { color: colors.white, fontSize: 15.5, fontWeight: '700' },
  matchSub: { color: colors.textMuted, fontSize: 12.5, marginTop: 2 },
  inspectorRoot: { flex: 1, backgroundColor: colors.bg },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  inspectorTitle: { color: colors.white, fontSize: 17, fontWeight: '800', flex: 1, marginRight: 10 },
  inspIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspDots: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  inspDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  inspDotActive: { width: 22, backgroundColor: colors.white },
  inspName: { color: colors.white, fontSize: 26, fontWeight: '900' },
  inspBio: { color: colors.textSecondary, fontSize: 14.5, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' },
  inspFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  inspAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inspActionText: { fontSize: 15, fontWeight: '800' },
  matchBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  matchModal: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.rose,
  },
  matchTitle: { color: colors.white, fontSize: 28, fontWeight: '900' },
  matchDesc: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginBottom: 6 },
});
