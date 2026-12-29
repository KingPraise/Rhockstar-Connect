import { useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import {
  blockUser,
  deletePostById,
  toggleLikePost,
  toggleSavePost,
  voteOnPoll,
  type Post,
} from '../lib/services';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/useAuthStore';
import { timeAgo } from '../lib/age';
import { colors } from '../theme/colors';
import { Avatar } from './Avatar';
import { ImageViewerModal } from './ImageViewerModal';
import { ReportModal } from './ReportModal';
import { VideoPostPlayer } from './VideoPostPlayer';

const CARD_MEDIA_W = Dimensions.get('window').width - 28;
const TRUNCATE_CHAR_THRESHOLD = 135;

export function PostCard({
  post,
  index = 0,
  onBlocked,
}: {
  post: Post;
  index?: number;
  onBlocked?: (uid: string) => void;
}) {
  const { profile, setProfile } = useAuthStore();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const isLiked = Boolean(profile?.uid && (post.likes || []).includes(profile.uid));
  const isSaved = Boolean(profile?.savedPosts?.includes(post.id));
  const isOwner = Boolean(profile?.uid && profile.uid === post.userId);
  const images = (
    post.images && post.images.length > 0 ? post.images : post.imageUrl ? [post.imageUrl] : []
  ).filter(Boolean);

  const contentText = post.content?.trim() || '';
  const hasManyLines = contentText.split('\n').length > 3;
  const shouldTruncate = contentText.length > TRUNCATE_CHAR_THRESHOLD || hasManyLines;

  const heartScale = useSharedValue(1);
  const heartAnim = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const handleLike = async () => {
    if (!profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    heartScale.value = withSequence(
      withSpring(1.38, { damping: 8, stiffness: 320 }),
      withSpring(1, { damping: 12, stiffness: 260 })
    );
    await toggleLikePost(post, profile).catch(() => {});
  };

  const handleSave = async () => {
    if (!profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const saved = await toggleSavePost(profile.uid, post.id, isSaved).catch(() => isSaved);
    const current = profile.savedPosts || [];
    const next = saved
      ? Array.from(new Set([...current, post.id]))
      : current.filter((id) => id !== post.id);
    setProfile({ ...profile, savedPosts: next });
  };

  const handleShare = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({
      message: `${post.user?.name}: ${contentText.slice(0, 140)}\nhttps://rhockstarconnect.com/feed?postId=${post.id}`,
    }).catch(() => {});
  };

  const handleOptions = () => {
    if (!profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isOwner) {
      Alert.alert('Post Options', undefined, [
        {
          text: isSaved ? 'Remove Bookmark' : 'Save Post',
          onPress: () => void handleSave(),
        },
        {
          text: 'Delete Post',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Delete Post?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => void deletePostById(post.id),
              },
            ]);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    Alert.alert('Safety & Options', undefined, [
      {
        text: isSaved ? 'Remove Bookmark' : 'Save Post',
        onPress: () => void handleSave(),
      },
      { text: 'Report Post', onPress: () => setReportOpen(true) },
      {
        text: `Block @${post.user?.handle || 'user'}`,
        style: 'destructive',
        onPress: async () => {
          await blockUser(profile.uid, post.userId);
          const next = [...(profile.blockedUsers || []), post.userId];
          setProfile({ ...profile, blockedUsers: next });
          onBlocked?.(post.userId);
          Alert.alert('User Blocked', 'Their posts will no longer appear in your feed.');
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openMentionedProfile = async (rawHandle: string) => {
    const clean = rawHandle.replace(/^@/, '').toLowerCase();
    try {
      const snap = await getDocs(
        query(collection(db, 'users'), where('username', '==', clean), limit(1))
      );
      if (!snap.empty) {
        router.push(`/user/${snap.docs[0].id}`);
      } else {
        Alert.alert('Not Found', `Could not find @${clean}.`);
      }
    } catch {
      Alert.alert('Error', `Could not open @${clean}.`);
    }
  };

  const renderContentWithMentions = (text: string) => {
    const parts = text.split(/(@[a-zA-Z0-9_]+)/g);
    return (
      <Text
        style={styles.content}
        numberOfLines={!expanded && shouldTruncate ? 3 : undefined}
        ellipsizeMode="tail"
      >
        {parts.map((part, idx) => {
          if (/^@[a-zA-Z0-9_]+$/.test(part)) {
            return (
              <Text
                key={`${part}-${idx}`}
                style={{ color: colors.cyan, fontWeight: '700' }}
                onPress={() => void openMentionedProfile(part)}
              >
                {part}
              </Text>
            );
          }
          return part;
        })}
      </Text>
    );
  };

  const tier = post.user?.subscriptionTier;

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 5) * 40).duration(240)}
      style={styles.card}
    >
      {/* Compact Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.author}
          onPress={() => router.push(`/user/${post.userId}`)}
        >
          <Avatar uri={post.user?.avatar} name={post.user?.name} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.name} numberOfLines={1}>
                {post.user?.name || 'Member'}
              </Text>
              {(tier === 'pro' || tier === 'elite') && (
                <Ionicons
                  name="checkmark-circle"
                  size={13}
                  color={tier === 'elite' ? colors.amber : colors.cyan}
                />
              )}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              @{post.user?.handle || 'member'} • {timeAgo(post.createdAt)}
            </Text>
          </View>
        </Pressable>

        <Pressable onPress={handleOptions} style={styles.moreBtn} hitSlop={8}>
          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Body text truncated to 3 lines with inline See more / See less */}
      {Boolean(contentText) && (
        <View style={styles.contentWrap}>
          <Pressable onPress={() => (shouldTruncate ? setExpanded((e) => !e) : router.push(`/post/${post.id}`))}>
            {renderContentWithMentions(contentText)}
          </Pressable>
          {shouldTruncate && (
            <Pressable onPress={() => setExpanded((e) => !e)} hitSlop={6}>
              <Text style={styles.seeMore}>{expanded ? 'See less' : 'See more'}</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Document Attachment */}
      {Boolean(post.documentUrl) && (
        <Pressable
          style={styles.docCard}
          onPress={() => void Linking.openURL(post.documentUrl!)}
        >
          <View style={styles.docIcon}>
            <Ionicons name="document-text" size={18} color={colors.cyan} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.docName} numberOfLines={1}>
              {post.documentName || 'Attached Document'}
            </Text>
            <Text style={styles.docSub}>Tap to open file</Text>
          </View>
          <Ionicons name="open-outline" size={16} color={colors.textMuted} />
        </Pressable>
      )}

      {/* Video Attachment */}
      {Boolean(post.videoUrl) && (
        <View style={styles.mediaWrap}>
          <VideoPostPlayer url={post.videoUrl!} />
        </View>
      )}

      {/* Poll */}
      {post.poll && (
        <View style={styles.pollBox}>
          <Text style={styles.pollQ}>{post.poll.question}</Text>
          {post.poll.options.map((opt) => {
            const total = post.poll?.totalVotes || 0;
            const pct = total > 0 ? Math.round((opt.votes.length / total) * 100) : 0;
            const voted = Boolean(profile?.uid && opt.votes.includes(profile.uid));
            return (
              <Pressable
                key={opt.id}
                onPress={() => profile && void voteOnPoll(post.id, opt.id, profile.uid)}
                style={[styles.pollOpt, voted && styles.pollOptActive]}
              >
                <View style={[styles.pollBar, { width: `${pct}%` }]} />
                <Text style={styles.pollOptText} numberOfLines={1}>
                  {opt.text}
                </Text>
                <Text style={styles.pollPct}>{pct}%</Text>
              </Pressable>
            );
          })}
          <Text style={styles.pollMeta}>{post.poll.totalVotes || 0} votes</Text>
        </View>
      )}

      {/* Swipeable Multi-Photo Gallery */}
      {images.length > 0 && (
        <View style={styles.mediaWrap}>
          {images.length === 1 ? (
            <Pressable onPress={() => setViewerIndex(0)}>
              <Image
                source={{ uri: images[0] }}
                style={styles.singleImg}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            </Pressable>
          ) : (
            <View>
              <FlatList
                data={images}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item, i) => `${post.id}-img-${i}-${item}`}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(e.nativeEvent.contentOffset.x / CARD_MEDIA_W);
                  setPhotoIdx(idx);
                }}
                renderItem={({ item, index: idx }) => (
                  <Pressable onPress={() => setViewerIndex(idx)}>
                    <Image
                      source={{ uri: item }}
                      style={{ width: CARD_MEDIA_W, height: 210 }}
                      contentFit="cover"
                      transition={180}
                      cachePolicy="memory-disk"
                    />
                  </Pressable>
                )}
              />
              <View style={styles.dotsRow}>
                {images.map((_, i) => (
                  <View key={i} style={[styles.dot, i === photoIdx && styles.dotActive]} />
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* Compact Action Bar */}
      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={handleLike}>
          <Animated.View style={heartAnim}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={19}
              color={isLiked ? colors.rose : colors.textMuted}
            />
          </Animated.View>
          <Text style={[styles.actionText, isLiked && { color: colors.rose }]}>
            {(post.likes || []).length}
          </Text>
        </Pressable>

        <Pressable
          style={styles.actionBtn}
          onPress={() => router.push(`/post/${post.id}`)}
        >
          <Ionicons name="chatbubble-outline" size={17} color={colors.textMuted} />
          <Text style={styles.actionText}>{post.commentsCount || 0}</Text>
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={handleSave}>
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={17}
            color={isSaved ? colors.brandBright : colors.textMuted}
          />
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={handleShare}>
          <Ionicons name="share-social-outline" size={17} color={colors.textMuted} />
        </Pressable>
      </View>

      {viewerIndex !== null && (
        <ImageViewerModal
          visible={viewerIndex !== null}
          images={images}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {profile && (
        <ReportModal
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          targetId={post.id}
          targetType="post"
          reporterId={profile.uid}
          targetLabel="post"
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    paddingTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginBottom: 7,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  moreBtn: {
    padding: 4,
    borderRadius: 8,
  },
  contentWrap: {
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  content: {
    color: colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
  },
  seeMore: {
    color: colors.brandBright,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 3,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  docIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: { color: colors.white, fontSize: 13, fontWeight: '700' },
  docSub: { color: colors.textMuted, fontSize: 11 },
  mediaWrap: {
    marginTop: 2,
    backgroundColor: colors.bgDeep,
  },
  singleImg: {
    width: '100%',
    height: 210,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    width: 15,
    backgroundColor: colors.white,
  },
  pollBox: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(139,92,246,0.08)',
    borderWidth: 1,
    borderColor: colors.borderBrand,
    gap: 6,
  },
  pollQ: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  pollOpt: {
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  pollOptActive: {
    borderColor: colors.brandBright,
  },
  pollBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(168,85,247,0.28)',
  },
  pollOptText: {
    color: colors.white,
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  pollPct: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '800',
    marginLeft: 8,
  },
  pollMeta: {
    color: colors.textMuted,
    fontSize: 10.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  actionText: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
  },
});
