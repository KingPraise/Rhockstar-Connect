import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { router, useLocalSearchParams } from 'expo-router';
import { collection, doc, getDocs, limit, onSnapshot, query, where } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  acceptConnectionRequest,
  blockUser,
  checkIsFollowing,
  fetchUserConnections,
  getOrCreateChat,
  recordDatingSwipe,
  sendConnectionRequest,
  subscribeToUserPosts,
  toggleFollow,
  trackProfileView,
  type ConnectionRecord,
  type Post,
} from '../../src/lib/services';
import {
  formatLocation,
  getConnectionsCount,
  getFollowersCount,
  getProfileViewsCount,
  getStardomInfo,
  isVerifiedUser,
} from '../../src/lib/age';
import { getProfileTheme } from '../../src/lib/profileProgress';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { ImageViewerModal } from '../../src/components/ImageViewerModal';
import { PostCard } from '../../src/components/PostCard';
import { promptPremiumLock } from '../../src/components/PremiumLockModal';
import { ReportModal } from '../../src/components/ReportModal';
import { showToast } from '../../src/components/ToastBanner';
import { colors } from '../../src/theme/colors';

type UserTab = 'posts' | 'about' | 'experience' | 'skills' | 'portfolio' | 'dating';

export default function UserProfileScreen() {
  const { uid: rawUid, username: queryUsername } = useLocalSearchParams<{
    uid: string;
    username?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [resolvedUid, setResolvedUid] = useState<string | null>(null);
  const [target, setTarget] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [connRecord, setConnRecord] = useState<ConnectionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<UserTab>('posts');
  const [reportOpen, setReportOpen] = useState(false);
  const [lightboxImgs, setLightboxImgs] = useState<string[] | null>(null);
  const [datingLiked, setDatingLiked] = useState(false);

  // Resolve either direct UID or ?username= / @handle
  useEffect(() => {
    let active = true;
    const resolve = async () => {
      if (queryUsername) {
        const clean = queryUsername.replace(/^@/, '').toLowerCase();
        const snap = await getDocs(
          query(collection(db, 'users'), where('username', '==', clean), limit(1))
        ).catch(() => null);
        if (active && snap && !snap.empty) {
          setResolvedUid(snap.docs[0].id);
          return;
        }
      }
      if (rawUid) {
        if (rawUid.startsWith('@')) {
          const clean = rawUid.slice(1).toLowerCase();
          const snap = await getDocs(
            query(collection(db, 'users'), where('username', '==', clean), limit(1))
          ).catch(() => null);
          if (active && snap && !snap.empty) {
            setResolvedUid(snap.docs[0].id);
            return;
          }
        }
        if (active) setResolvedUid(rawUid);
      }
    };
    void resolve();
    return () => {
      active = false;
    };
  }, [rawUid, queryUsername]);

  // Live onSnapshot listener for real-time profile updates
  useEffect(() => {
    if (!resolvedUid) return;
    const unsubUser = onSnapshot(
      doc(db, 'users', resolvedUid),
      (snap) => {
        if (snap.exists()) {
          setTarget({ uid: snap.id, ...snap.data() } as UserProfile);
        } else {
          setTarget(null);
        }
        setLoading(false);
      },
      () => setLoading(false)
    );

    if (profile?.uid && profile.uid !== resolvedUid) {
      void checkIsFollowing(profile.uid, resolvedUid).then(setIsFollowing);
      void trackProfileView(resolvedUid, profile.uid, profile);
      void fetchUserConnections(profile.uid).then((list) => {
        const found = list.find(
          (c) =>
            (c.fromUserId === profile.uid && c.toUserId === resolvedUid) ||
            (c.fromUserId === resolvedUid && c.toUserId === profile.uid)
        );
        setConnRecord(found || null);
      });
    }

    const unsubPosts = subscribeToUserPosts(resolvedUid, setPosts);
    return () => {
      unsubUser();
      unsubPosts();
    };
  }, [resolvedUid, profile?.uid]);

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.brandBright} size="large" />
      </View>
    );
  }

  if (!target) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={{ color: colors.textMuted }}>User not found.</Text>
      </View>
    );
  }

  const isMe = profile?.uid === target.uid;
  const theme = getProfileTheme(target.profileTheme);
  const stardom = getStardomInfo(target.stardomXP || 0);
  const isPaidViewer =
    isMe ||
    profile?.role === 'admin' ||
    profile?.subscriptionTier === 'pro' ||
    profile?.subscriptionTier === 'elite';

  const showDatingTab = Boolean(target.datingActive && target.accountType !== 'employer');
  const tabs: Array<{ key: UserTab; label: string }> = [
    { key: 'posts', label: `Posts (${posts.length})` },
    { key: 'about', label: 'About' },
    { key: 'experience', label: 'Experience' },
    { key: 'skills', label: 'Skills' },
    { key: 'portfolio', label: 'Portfolio' },
    ...(showDatingTab ? [{ key: 'dating' as const, label: '💖 Dating' }] : []),
  ];

  const handleConnectTap = async () => {
    if (!profile) {
      promptGuestAuth('connect with members');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!connRecord) {
      const res = await sendConnectionRequest(profile, target.uid);
      if (res.success) {
        setConnRecord({
          id: 'temp',
          fromUserId: profile.uid,
          toUserId: target.uid,
          status: 'pending',
        });
        showToast('Connection request sent!', 'success');
      } else if (res.error) {
        Alert.alert('Connection', res.error);
      }
      return;
    }
    if (connRecord.status === 'pending' && connRecord.toUserId === profile.uid) {
      await acceptConnectionRequest(connRecord.id, profile, target.uid);
      setConnRecord({ ...connRecord, status: 'accepted' });
      showToast('Connected!', 'success');
    }
  };

  const connLabel = !connRecord
    ? 'Connect'
    : connRecord.status === 'accepted'
      ? 'Connected ✓'
      : connRecord.fromUserId === profile?.uid
        ? 'Pending'
        : 'Accept';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
    >
      <Pressable
        onPress={() => {
          if (target.coverImage) setLightboxImgs([target.coverImage]);
        }}
      >
        <LinearGradient
          colors={theme.colors}
          style={[styles.cover, { paddingTop: insets.top + 8 }]}
        >
          {Boolean(target.coverImage) && (
            <Image
              source={{ uri: target.coverImage }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          )}
          <Pressable style={styles.circleBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </Pressable>
          {!isMe && (
            <Pressable
              style={styles.circleBtn}
              onPress={() => {
                if (!profile) {
                  promptGuestAuth('report or block accounts');
                  return;
                }
                Alert.alert('Safety Options', undefined, [
                  { text: 'Report User', onPress: () => setReportOpen(true) },
                  {
                    text: `Block @${target.username}`,
                    style: 'destructive',
                    onPress: async () => {
                      await blockUser(profile.uid, target.uid);
                      setProfile({
                        ...profile,
                        blockedUsers: [...(profile.blockedUsers || []), target.uid],
                      });
                      router.back();
                    },
                  },
                  { text: 'Cancel', style: 'cancel' },
                ]);
              }}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.white} />
            </Pressable>
          )}
        </LinearGradient>
      </Pressable>

      <View style={styles.card}>
        <Pressable
          style={styles.avatarBorder}
          onPress={() => {
            if (target.avatar) setLightboxImgs([target.avatar]);
          }}
        >
          <Avatar uri={target.avatar} name={target.fullName} size={82} />
        </Pressable>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={styles.name}>{target.fullName}</Text>
          {isVerifiedUser(target) && (
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={target.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
            />
          )}
          <View style={[styles.badgePill, { backgroundColor: `${stardom.current.color}22` }]}>
            <Ionicons name={stardom.current.icon} size={11} color={stardom.current.color} />
            <Text style={{ color: stardom.current.color, fontSize: 10.5, fontWeight: '800' }}>
              Lv.{stardom.current.level} {stardom.current.rank}
            </Text>
          </View>
          {Number(target.streakCount || 0) > 0 && (
            <View style={[styles.badgePill, { backgroundColor: colors.amberSoft }]}>
              <Ionicons name="flame" size={11} color={colors.amber} />
              <Text style={{ color: colors.amber, fontSize: 10.5, fontWeight: '800' }}>
                {target.streakCount}d
              </Text>
            </View>
          )}
        </View>

        <Text style={[styles.handle, { color: theme.accent }]}>@{target.username}</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, flexWrap: 'wrap' }}>
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            {getFollowersCount(target)} followers • {getConnectionsCount(target)} network
          </Text>
          <Pressable
            onPress={() => {
              if (!isPaidViewer) {
                promptPremiumLock(
                  'Profile View Analytics',
                  'Upgrade to Pro or Elite to unlock profile view counts and visitor insights.'
                );
              }
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Ionicons
              name={isPaidViewer ? 'eye-outline' : 'lock-closed'}
              size={12}
              color={isPaidViewer ? colors.brandBright : colors.amber}
            />
            <Text style={{ color: isPaidViewer ? colors.brandBright : colors.amber, fontSize: 12, fontWeight: '700' }}>
              {isPaidViewer ? `${getProfileViewsCount(target)} views` : '••• views (Pro)'}
            </Text>
          </Pressable>
        </View>

        {Boolean(target.headline) && <Text style={styles.bio}>{target.headline}</Text>}
        {Boolean(formatLocation(target.location)) && (
          <Text style={styles.loc}>📍 {formatLocation(target.location)}</Text>
        )}

        {!isMe && (
          <View style={styles.btnRow}>
            <Pressable
              style={[
                styles.btn,
                connRecord?.status === 'accepted' ? styles.btnSec : styles.btnPri,
              ]}
              onPress={() => void handleConnectTap()}
              disabled={
                connRecord?.status === 'accepted' ||
                (connRecord?.status === 'pending' && connRecord?.fromUserId === profile?.uid)
              }
            >
              <Text style={styles.btnText}>{connLabel}</Text>
            </Pressable>

            <Pressable
              style={[styles.btn, styles.btnSec]}
              onPress={async () => {
                if (!profile) {
                  promptGuestAuth('follow members');
                  return;
                }
                const next = await toggleFollow(profile, target.uid, isFollowing);
                setIsFollowing(next);
              }}
            >
              <Text style={styles.btnText}>{isFollowing ? 'Following' : 'Follow'}</Text>
            </Pressable>

            <Pressable
              style={[styles.btn, styles.btnSec]}
              onPress={async () => {
                if (!profile) {
                  promptGuestAuth('send messages');
                  return;
                }
                const chat = await getOrCreateChat(profile.uid, target.uid);
                router.push(`/chat/${chat.id}`);
              }}
            >
              <Text style={styles.btnText}>Message</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Profile Detail Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 7, paddingHorizontal: 14, paddingVertical: 12 }}
      >
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              style={[styles.tabPill, active && { backgroundColor: theme.accent, borderColor: theme.accent }]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[styles.tabTxt, active && { color: colors.white }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {tab === 'posts' && (
        <View style={{ paddingHorizontal: 14, gap: 12 }}>
          {posts.map((p, i) => (
            <PostCard key={p.id} post={p} index={i} />
          ))}
          {posts.length === 0 && (
            <Text style={styles.emptyTxt}>No posts shared yet.</Text>
          )}
        </View>
      )}

      {tab === 'about' && (
        <View style={styles.detailCard}>
          <Text style={styles.secH}>Bio</Text>
          <Text style={styles.secP}>{target.bio || 'No bio provided yet.'}</Text>

          {Boolean(target.relationship) && (
            <>
              <Text style={styles.secH}>Relationship Status</Text>
              <Text style={styles.secP}>{target.relationship}</Text>
            </>
          )}

          {Boolean(target.education) && (
            <>
              <Text style={styles.secH}>Education</Text>
              <Text style={styles.secP}>{target.education}</Text>
            </>
          )}

          {target.accountType === 'employer' &&
            (target.industry || target.companySize || target.foundedYear) && (
              <>
                <Text style={styles.secH}>Company Details</Text>
                <Text style={styles.secP}>
                  {[
                    target.industry && `Industry: ${target.industry}`,
                    target.companySize && `Size: ${target.companySize}`,
                    target.foundedYear && `Founded: ${target.foundedYear}`,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </>
            )}

          {Boolean(target.website) && (
            <Pressable
              onPress={() =>
                void Linking.openURL(
                  target.website!.startsWith('http') ? target.website! : `https://${target.website}`
                )
              }
            >
              <Text style={{ color: colors.cyan, fontSize: 13.5, fontWeight: '700' }}>
                🔗 {target.website}
              </Text>
            </Pressable>
          )}

          {target.socialLinks && Object.values(target.socialLinks).some(Boolean) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {Object.entries(target.socialLinks)
                .filter(([, u]) => Boolean(u))
                .map(([net, url]) => (
                  <Pressable
                    key={net}
                    style={styles.chip}
                    onPress={() =>
                      void Linking.openURL(url.startsWith('http') ? url : `https://${url}`)
                    }
                  >
                    <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '700' }}>
                      {net.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
            </View>
          )}
        </View>
      )}

      {tab === 'experience' && (
        <View style={styles.detailCard}>
          <Text style={styles.secH}>Work Experience</Text>
          {target.experience && target.experience.length > 0 ? (
            target.experience.map((exp, idx) => (
              <View key={exp.id || idx} style={styles.expItem}>
                <Text style={{ color: colors.white, fontSize: 14.5, fontWeight: '800' }}>
                  {exp.role}
                </Text>
                <Text style={{ color: colors.brandBright, fontSize: 13, fontWeight: '700' }}>
                  {exp.company} • {exp.period}
                </Text>
                {Boolean(exp.description) && (
                  <Text style={[styles.secP, { marginTop: 3 }]}>{exp.description}</Text>
                )}
              </View>
            ))
          ) : (
            <Text style={styles.secP}>No work experience listed yet.</Text>
          )}
        </View>
      )}

      {tab === 'skills' && (
        <View style={styles.detailCard}>
          <Text style={styles.secH}>Skills</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {(target.skills || []).map((s, i) => (
              <View key={i} style={styles.chip}>
                <Text style={{ color: colors.white, fontSize: 12, fontWeight: '700' }}>{s}</Text>
              </View>
            ))}
            {(!target.skills || target.skills.length === 0) && (
              <Text style={styles.secP}>No skills listed yet.</Text>
            )}
          </View>
          {target.certifications && target.certifications.length > 0 && (
            <>
              <Text style={[styles.secH, { marginTop: 8 }]}>Certifications</Text>
              <Text style={styles.secP}>{target.certifications.join(' • ')}</Text>
            </>
          )}
        </View>
      )}

      {tab === 'portfolio' && (
        <View style={styles.detailCard}>
          <Text style={styles.secH}>Portfolio & Resume</Text>
          {Boolean(target.resumeUrl) && (
            <Pressable
              style={styles.resumeBtn}
              onPress={() => void Linking.openURL(target.resumeUrl!)}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontSize: 13.5, fontWeight: '800' }}>
                Download / View Resume PDF
              </Text>
            </Pressable>
          )}
          {target.portfolio && target.portfolio.length > 0 ? (
            target.portfolio.map((link, i) => (
              <Pressable
                key={i}
                style={styles.linkRow}
                onPress={() =>
                  void Linking.openURL(link.startsWith('http') ? link : `https://${link}`)
                }
              >
                <Ionicons name="globe-outline" size={16} color={colors.brandBright} />
                <Text style={{ flex: 1, color: colors.brandBright, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                  {link}
                </Text>
                <Ionicons name="open-outline" size={15} color={colors.textMuted} />
              </Pressable>
            ))
          ) : !target.resumeUrl ? (
            <Text style={styles.secP}>No portfolio links or resume shared yet.</Text>
          ) : null}
        </View>
      )}

      {tab === 'dating' && showDatingTab && (
        <View style={styles.detailCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.secH}>18+ Dating Profile</Text>
            {!isMe && (
              <Pressable
                style={[styles.datingLikeBtn, datingLiked && { backgroundColor: colors.emerald }]}
                disabled={datingLiked}
                onPress={async () => {
                  if (!profile) {
                    promptGuestAuth('send a dating like');
                    return;
                  }
                  setDatingLiked(true);
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  const res = await recordDatingSwipe(profile, target, 'like');
                  if (res.isMatch) {
                    Alert.alert("It's a Match! 💖", `You and ${target.fullName} liked each other!`);
                  } else {
                    showToast(`Sent a Dating Like to ${target.fullName}!`, 'success');
                  }
                }}
              >
                <Ionicons name="heart" size={14} color={colors.white} />
                <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '800' }}>
                  {datingLiked ? 'Liked ✓' : 'Send Dating Like'}
                </Text>
              </Pressable>
            )}
          </View>

          {Boolean(target.datingGoals) && (
            <Text style={{ color: colors.rose, fontSize: 13, fontWeight: '700' }}>
              Looking for: {target.datingGoals}
            </Text>
          )}

          {target.datingPhotos && target.datingPhotos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {target.datingPhotos.map((uri, i) => (
                <Pressable key={uri + i} onPress={() => setLightboxImgs(target.datingPhotos!)}>
                  <Image
                    source={{ uri }}
                    style={{ width: 130, height: 165, borderRadius: 14 }}
                    contentFit="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}

          {target.datingPrompts &&
            target.datingPrompts
              .filter((p) => p.answer?.trim())
              .map((p, idx) => (
                <View key={idx} style={styles.promptBox}>
                  <Text style={{ color: colors.rose, fontSize: 11.5, fontWeight: '800' }}>
                    {p.prompt}
                  </Text>
                  <Text style={{ color: colors.white, fontSize: 13.5, marginTop: 3 }}>
                    {p.answer}
                  </Text>
                </View>
              ))}

          {target.datingInterests && target.datingInterests.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {target.datingInterests.map((int, idx) => (
                <View key={idx} style={styles.chip}>
                  <Text style={{ color: colors.white, fontSize: 12, fontWeight: '600' }}>{int}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <ImageViewerModal
        visible={Boolean(lightboxImgs)}
        images={lightboxImgs || []}
        onClose={() => setLightboxImgs(null)}
      />

      {profile && (
        <ReportModal
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          targetId={target.uid}
          targetType="user"
          reporterId={profile.uid}
          targetLabel={target.fullName}
          targetUserId={target.uid}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  cover: {
    height: 128,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    marginHorizontal: 14,
    marginTop: -40,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  avatarBorder: {
    alignSelf: 'flex-start',
    borderRadius: 46,
    borderWidth: 4,
    borderColor: colors.card,
    marginTop: -46,
    marginBottom: 8,
  },
  name: { color: colors.white, fontSize: 21, fontWeight: '900' },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  handle: { color: colors.brandBright, fontSize: 13.5, fontWeight: '700', marginTop: 2 },
  bio: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  loc: { color: colors.textMuted, fontSize: 12.5, marginTop: 5 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  btnPri: { backgroundColor: colors.brand },
  btnSec: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  btnText: { color: colors.white, fontSize: 13, fontWeight: '800' },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabTxt: { color: colors.textMuted, fontSize: 12.5, fontWeight: '800' },
  detailCard: {
    marginHorizontal: 14,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  secH: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  secP: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  expItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 2,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  datingLikeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.rose,
  },
  promptBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTxt: { color: colors.textMuted, fontSize: 13.5, textAlign: 'center', paddingVertical: 22 },
});
