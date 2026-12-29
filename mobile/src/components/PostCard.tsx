import { useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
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
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import {
  blockUser,
  deletePostById,
  toggleLikePost,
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

  const isLiked = Boolean(profile?.uid && (post.likes || []).includes(profile.uid));
  const isOwner = Boolean(profile?.uid && profile.uid === post.userId);
  const images = (post.images && post.images.length > 0 ? post.images : post.imageUrl ? [post.imageUrl] : []).filter(Boolean);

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

  const handleShare = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({
      message: `${post.user?.name}: ${post.content?.slice(0, 140) || ''}\nhttps://rhockstarconnect.com/feed?postId=${post.id}`,
    }).catch(() => {});
  };

  const handleOptions = () => {
    if (!profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isOwner) {
      Alert.alert('Post Options', undefined, [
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
      <Text style={styles.content}>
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
      entering={FadeInDown.delay(Math.min(index, 5) * 45).duration(280)}
      style={styles.card}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.author}
          onPress={() => router.push(`/user/${post.userId}`)}
        >
          <Avatar uri={post.user?.avatar} name={post.user?.name} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={styles.name} numberOfLines={1}>
                {post.user?.name || 'Member'}
              </Text>
              {(tier === 'pro' || tier === 'elite') && (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={tier === 'elite' ? colors.amber : colors.cyan}
                />
              )}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              @{post.user?.handle || 'member'} • {timeAgo(post.createdAt)}
            </Text>
          </View>
        </Pressable>

        <Pressable onPress={handleOptions} style={styles.moreBtn}>
          <Ionicons name="ellipsis-horizontal" size={19} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Body text with clickable @mentions */}
      {Boolean(post.content?.trim()) && (
        <Pressable onPress={() => router.push(`/post/${post.id}`)}>
          {renderContentWithMentions(post.content)}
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

      {/* Swipeable Multi-Photo Gallery (No Arrow Buttons) */}
      {images.length > 0 && (
        <View style={styles.mediaWrap}>
          {images.length === 1 ? (
            <Pressable onPress={() => setViewerIndex(0)}>
              <Image
                source={{ uri: images[0] }}
                style={styles.singleImg}
                contentFit="cover"
                transition={200}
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
                      style={{ width: CARD_MEDIA_W, height: 270 }}
                      contentFit="cover"
                      transition={200}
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

      {/* Action Bar */}
      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={handleLike}>
          <Animated.View style={heartAnim}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={21}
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
          <Ionicons name="chatbubble-outline" size={19} color={colors.textMuted} />
          <Text style={styles.actionText}>{post.commentsCount || 0}</Text>
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={handleShare}>
          <Ionicons name="share-social-outline" size={19} color={colors.textMuted} />
          <Text style={styles.actionText}>Share</Text>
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
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  moreBtn: {
    padding: 6,
    borderRadius: 10,
  },
  content: {
    color: colors.textSecondary,
    fontSize: 14.5,
    lineHeight: 21,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  mediaWrap: {
    marginTop: 2,
    backgroundColor: colors.bgDeep,
  },
  singleImg: {
    width: '100%',
    height: 270,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.white,
  },
  pollBox: {
    marginHorizontal: 14,
    marginBottom: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(139,92,246,0.08)',
    borderWidth: 1,
    borderColor: colors.borderBrand,
    gap: 8,
  },
  pollQ: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  pollOpt: {
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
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
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  pollPct: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  pollMeta: {
    color: colors.textMuted,
    fontSize: 11,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 4,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  actionText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
});
