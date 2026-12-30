import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { router, useLocalSearchParams } from 'expo-router';
import {
  blockUser,
  checkIsFollowing,
  fetchUserById,
  getOrCreateChat,
  subscribeToUserPosts,
  toggleFollow,
  trackProfileView,
  type Post,
} from '../../src/lib/services';
import {
  formatLocation,
  getConnectionsCount,
  getFollowersCount,
  getProfileViewsCount,
  isVerifiedUser,
} from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { PostCard } from '../../src/components/PostCard';
import { ReportModal } from '../../src/components/ReportModal';
import { colors } from '../../src/theme/colors';

export default function UserProfileScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [target, setTarget] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!uid) return;
    void fetchUserById(uid).then((u) => {
      setTarget(u);
      setLoading(false);
    });
    if (profile?.uid && profile.uid !== uid) {
      void checkIsFollowing(profile.uid, uid).then(setIsFollowing);
      void trackProfileView(uid, profile.uid);
    }
    const unsub = subscribeToUserPosts(uid, setPosts);
    return () => unsub();
  }, [uid, profile?.uid]);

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

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
    >
      <LinearGradient
        colors={['#4c1d95', '#1e1b4b', '#060916']}
        style={[styles.cover, { paddingTop: insets.top + 8 }]}
      >
        <Pressable style={styles.circleBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        {!isMe && (
          <Pressable
            style={styles.circleBtn}
            onPress={() => {
              Alert.alert('Safety Options', undefined, [
                { text: 'Report User', onPress: () => setReportOpen(true) },
                {
                  text: `Block @${target.username}`,
                  style: 'destructive',
                  onPress: async () => {
                    if (!profile) return;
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

      <View style={styles.card}>
        <View style={styles.avatarBorder}>
          <Avatar uri={target.avatar} name={target.fullName} size={82} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.name}>{target.fullName}</Text>
          {isVerifiedUser(target) && (
            <Ionicons name="checkmark-circle" size={18} color={target.subscriptionTier === 'elite' ? colors.amber : colors.cyan} />
          )}
        </View>
        <Text style={styles.handle}>@{target.username}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
          {getFollowersCount(target)} followers • {getConnectionsCount(target)} network • {getProfileViewsCount(target)} views
        </Text>
        {Boolean(target.headline) && <Text style={styles.bio}>{target.headline}</Text>}
        {Boolean(target.bio) && <Text style={styles.bio}>{target.bio}</Text>}
        {Boolean(formatLocation(target.location)) && (
          <Text style={styles.loc}>{formatLocation(target.location)}</Text>
        )}

        {!isMe && profile && (
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.btn, isFollowing ? styles.btnSec : styles.btnPri]}
              onPress={async () => {
                const next = await toggleFollow(profile, target.uid, isFollowing);
                setIsFollowing(next);
              }}
            >
              <Text style={styles.btnText}>{isFollowing ? 'Following' : 'Follow'}</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.btnSec]}
              onPress={async () => {
                const chat = await getOrCreateChat(profile.uid, target.uid);
                router.push(`/chat/${chat.id}`);
              }}
            >
              <Text style={styles.btnText}>Message</Text>
            </Pressable>
          </View>
        )}
      </View>

      <Text style={styles.section}>Posts ({posts.length})</Text>
      <View style={{ paddingHorizontal: 14, gap: 12 }}>
        {posts.map((p, i) => (
          <PostCard key={p.id} post={p} index={i} />
        ))}
      </View>

      {profile && (
        <ReportModal
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          targetId={target.uid}
          targetType="user"
          reporterId={profile.uid}
          targetLabel={target.fullName}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  cover: {
    height: 124,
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
  name: { color: colors.white, fontSize: 22, fontWeight: '900' },
  handle: { color: colors.brandBright, fontSize: 13.5, fontWeight: '600', marginTop: 2 },
  bio: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  loc: { color: colors.textMuted, fontSize: 12.5, marginTop: 6 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: 'center' },
  btnPri: { backgroundColor: colors.brand },
  btnSec: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  btnText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  section: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 10,
  },
});
