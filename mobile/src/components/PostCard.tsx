import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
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
  fetchUserById,
  toggleLikePost,
  toggleSavePost,
  updatePostContent,
  voteOnPoll,
  type Post,
} from '../lib/services';
import { saveMediaToGallery } from '../lib/download';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore, type UserProfile } from '../store/useAuthStore';
import { isVerifiedUser, timeAgo } from '../lib/age';
import { colors } from '../theme/colors';
import { Avatar } from './Avatar';
import { promptGuestAuth } from './AuthRequiredModal';
import { ImageViewerModal } from './ImageViewerModal';
import { ReportModal } from './ReportModal';
import { VideoPostPlayer } from './VideoPostPlayer';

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
  const [reportOpen, setReportOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Edit Post state
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState(post.content || '');
  const [savingEdit, setSavingEdit] = useState(false);

  // Likes list modal
  const [likesOpen, setLikesOpen] = useState(false);
  const [likers, setLikers] = useState<UserProfile[]>([]);
  const [loadingLikers, setLoadingLikers] = useState(false);

  const isLiked = Boolean(profile?.uid && (post.likes || []).includes(profile.uid));
  const isSaved = Boolean(profile?.savedPosts?.includes(post.id));
  const isOwner = Boolean(profile?.uid && (profile.uid === post.userId || profile.role === 'admin'));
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
    if (!profile) {
      promptGuestAuth('like posts');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    heartScale.value = withSequence(
      withSpring(1.38, { damping: 8, stiffness: 320 }),
      withSpring(1, { damping: 12, stiffness: 260 })
    );
    await toggleLikePost(post, profile).catch(() => {});
  };

  const openLikesModal = async () => {
    setLikesOpen(true);
    if (!post.likes?.length) {
      setLikers([]);
      return;
    }
    setLoadingLikers(true);
    const loaded = await Promise.all(post.likes.slice(0, 40).map((uid) => fetchUserById(uid)));
    setLikers(loaded.filter(Boolean) as UserProfile[]);
    setLoadingLikers(false);
  };

  const handleSave = async () => {
    if (!profile) {
      promptGuestAuth('save posts');
      return;
    }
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
      message: `${post.user?.name || 'Member'}: ${contentText.slice(0, 140)}\nhttps://rhockstarconnect.com/feed?postId=${post.id}`,
    }).catch(() => {});
  };

  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    setSavingEdit(true);
    try {
      await updatePostContent(post.id, editText);
      setEditOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Alert.alert('Edit Failed', (err as Error).message || 'Could not update post.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleOptions = () => {
    if (!profile) {
      promptGuestAuth('access post options');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setOptionsOpen(true);
  };

  const confirmDeletePost = () => {
    setOptionsOpen(false);
    Alert.alert('Delete Post?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void deletePostById(post.id),
      },
    ]);
  };

  const handleBlockAuthor = async () => {
    if (!profile) return;
    setOptionsOpen(false);
    await blockUser(profile.uid, post.userId);
    const next = [...(profile.blockedUsers || []), post.userId];
    setProfile({ ...profile, blockedUsers: next });
    onBlocked?.(post.userId);
    Alert.alert('User Blocked', 'Their posts will no longer appear in your feed.');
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

  const renderMediaGrid = () => {
    if (images.length === 0) return null;

    if (images.length === 1) {
      return (
        <Pressable onPress={() => setViewerIndex(0)}>
          <Image
            source={{ uri: images[0] }}
            style={styles.singleImg}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
          />
        </Pressable>
      );
    }

    if (images.length === 2) {
      return (
        <View style={styles.gridRow}>
          {images.map((uri, i) => (
            <Pressable key={uri + i} style={{ flex: 1 }} onPress={() => setViewerIndex(i)}>
              <Image source={{ uri }} style={styles.twoImg} contentFit="cover" cachePolicy="memory-disk" />
            </Pressable>
          ))}
        </View>
      );
    }

    if (images.length === 3) {
      return (
        <View style={styles.gridRow}>
          <Pressable style={{ flex: 1.25 }} onPress={() => setViewerIndex(0)}>
            <Image source={{ uri: images[0] }} style={styles.threeTall} contentFit="cover" cachePolicy="memory-disk" />
          </Pressable>
          <View style={{ flex: 1, gap: 3 }}>
            <Pressable style={{ flex: 1 }} onPress={() => setViewerIndex(1)}>
              <Image source={{ uri: images[1] }} style={styles.threeHalf} contentFit="cover" cachePolicy="memory-disk" />
            </Pressable>
            <Pressable style={{ flex: 1 }} onPress={() => setViewerIndex(2)}>
              <Image source={{ uri: images[2] }} style={styles.threeHalf} contentFit="cover" cachePolicy="memory-disk" />
            </Pressable>
          </View>
        </View>
      );
    }

    const extra = images.length - 4;
    return (
      <View style={styles.grid2x2}>
        {images.slice(0, 4).map((uri, i) => (
          <Pressable key={uri + i} style={styles.gridCell} onPress={() => setViewerIndex(i)}>
            <Image source={{ uri }} style={styles.gridImg} contentFit="cover" cachePolicy="memory-disk" />
            {i === 3 && extra > 0 && (
              <View style={styles.moreOverlay}>
                <Text style={styles.moreOverlayTxt}>+{extra}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>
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
          <Avatar uri={post.user?.avatar} name={post.user?.name || 'Member'} size={36} />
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

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {profile?.uid !== post.userId && (
            <Pressable
              onPress={() => setReportOpen(true)}
              style={styles.moreBtn}
              hitSlop={8}
              accessibilityLabel="Report Post"
            >
              <Ionicons name="flag-outline" size={16} color={colors.textDim} />
            </Pressable>
          )}
          <Pressable onPress={handleOptions} style={styles.moreBtn} hitSlop={8}>
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      {/* Body text truncated to 3 lines with inline See more / See less */}
      {Boolean(contentText) && (
        <View style={styles.contentWrap}>
          <Pressable
            onPress={() => (shouldTruncate ? setExpanded((e) => !e) : router.push(`/post/${post.id}`))}
          >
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
            <Text style={styles.docSub}>Tap to open / download file</Text>
          </View>
          <Ionicons name="download-outline" size={17} color={colors.cyan} />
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

      {/* Multi-Image Visible Grid */}
      {images.length > 0 && <View style={styles.mediaWrap}>{renderMediaGrid()}</View>}

      {/* Compact Action Bar */}
      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={handleLike} onLongPress={() => void openLikesModal()}>
          <Animated.View style={heartAnim}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={19}
              color={isLiked ? colors.rose : colors.textMuted}
            />
          </Animated.View>
          <Pressable onPress={() => void openLikesModal()} hitSlop={6}>
            <Text style={[styles.actionText, isLiked && { color: colors.rose }]}>
              {(post.likes || []).length}
            </Text>
          </Pressable>
        </Pressable>

        <Pressable style={styles.actionBtn} onPress={() => router.push(`/post/${post.id}`)}>
          <Ionicons name="chatbubble-outline" size={17} color={colors.textMuted} />
          <Text style={styles.actionText}>{post.commentsCount || (post.comments?.length || 0)}</Text>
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

      {/* Edit Post Modal */}
      <Modal visible={editOpen} transparent animationType="fade" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Post</Text>
            <TextInput
              style={styles.editInput}
              value={editText}
              onChangeText={setEditText}
              multiline
              autoFocus
              placeholder="Update your post..."
              placeholderTextColor={colors.textDim}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={[styles.mBtn, { backgroundColor: colors.input }]} onPress={() => setEditOpen(false)}>
                <Text style={styles.mBtnTxt}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.mBtn, { backgroundColor: colors.brand, opacity: savingEdit ? 0.6 : 1 }]}
                onPress={() => void handleSaveEdit()}
                disabled={savingEdit}
              >
                <Text style={styles.mBtnTxt}>{savingEdit ? 'Saving...' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Likers Modal (Real names & avatars!) */}
      <Modal visible={likesOpen} transparent animationType="slide" onRequestClose={() => setLikesOpen(false)}>
        <View style={styles.modalBackdropBottom}>
          <View style={styles.likesSheet}>
            <View style={styles.likesHead}>
              <Text style={styles.modalTitle}>Liked by ({post.likes?.length || 0})</Text>
              <Pressable onPress={() => setLikesOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            {loadingLikers ? (
              <ActivityIndicator color={colors.brandBright} style={{ paddingVertical: 24 }} />
            ) : (
              <FlatList
                data={likers}
                keyExtractor={(u) => u.uid}
                style={{ maxHeight: 320 }}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.likerRow}
                    onPress={() => {
                      setLikesOpen(false);
                      router.push(`/user/${item.uid}`);
                    }}
                  >
                    <Avatar uri={item.avatar} name={item.fullName} size={38} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={styles.likerName}>{item.fullName}</Text>
                        {isVerifiedUser(item) && (
                          <Ionicons
                            name="checkmark-circle"
                            size={13}
                            color={item.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                          />
                        )}
                      </View>
                      <Text style={styles.likerHandle}>@{item.username}</Text>
                    </View>
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                    No likes yet.
                  </Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Post Options Bottom Sheet (replaces Android 3-button Alert limit) */}
      <Modal
        visible={optionsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setOptionsOpen(false)}
      >
        <Pressable style={styles.modalBackdropBottom} onPress={() => setOptionsOpen(false)}>
          <Pressable style={styles.optionsSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <View style={styles.likesHead}>
              <Text style={styles.modalTitle}>Post Options</Text>
              <Pressable onPress={() => setOptionsOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            {isOwner && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  setOptionsOpen(false);
                  setEditText(post.content || '');
                  setEditOpen(true);
                }}
              >
                <Ionicons name="create-outline" size={20} color={colors.white} />
                <Text style={styles.optTxt}>Edit Post</Text>
              </Pressable>
            )}

            <Pressable
              style={styles.optRow}
              onPress={() => {
                setOptionsOpen(false);
                void handleSave();
              }}
            >
              <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.brandBright} />
              <Text style={styles.optTxt}>{isSaved ? 'Remove Bookmark' : 'Save Post'}</Text>
            </Pressable>

            {images.length > 0 && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  setOptionsOpen(false);
                  void saveMediaToGallery(images[0], 'image');
                }}
              >
                <Ionicons name="download-outline" size={20} color={colors.emerald} />
                <Text style={styles.optTxt}>Download Photo</Text>
              </Pressable>
            )}

            {Boolean(post.videoUrl) && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  setOptionsOpen(false);
                  void saveMediaToGallery(post.videoUrl!, 'video');
                }}
              >
                <Ionicons name="download-outline" size={20} color={colors.emerald} />
                <Text style={styles.optTxt}>Download Video</Text>
              </Pressable>
            )}

            {profile && profile.uid !== post.userId && (
              <>
                <Pressable
                  style={styles.optRow}
                  onPress={() => {
                    setOptionsOpen(false);
                    setReportOpen(true);
                  }}
                >
                  <Ionicons name="flag-outline" size={20} color={colors.amber} />
                  <Text style={styles.optTxt}>Report Post</Text>
                </Pressable>
                <Pressable style={styles.optRow} onPress={() => void handleBlockAuthor()}>
                  <Ionicons name="ban-outline" size={20} color={colors.rose} />
                  <Text style={[styles.optTxt, { color: colors.rose }]}>
                    Block @{post.user?.handle || 'user'}
                  </Text>
                </Pressable>
              </>
            )}

            {isOwner && (
              <Pressable style={styles.optRow} onPress={confirmDeletePost}>
                <Ionicons name="trash-outline" size={20} color={colors.rose} />
                <Text style={[styles.optTxt, { color: colors.rose }]}>Delete Post</Text>
              </Pressable>
            )}

            <Pressable style={styles.optCancelBtn} onPress={() => setOptionsOpen(false)}>
              <Text style={styles.optCancelTxt}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {profile && (
        <ReportModal
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          targetId={post.id}
          targetType="post"
          reporterId={profile.uid}
          targetLabel="post"
          targetUserId={post.userId}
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
  name: { color: colors.white, fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  meta: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  moreBtn: { padding: 4, borderRadius: 8 },
  contentWrap: { paddingHorizontal: 12, marginBottom: 8 },
  content: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 },
  seeMore: { color: colors.brandBright, fontSize: 12.5, fontWeight: '700', marginTop: 3 },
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
  mediaWrap: { marginTop: 2, backgroundColor: colors.bgDeep },
  singleImg: { width: '100%', height: 220 },
  gridRow: { flexDirection: 'row', gap: 3, height: 210 },
  twoImg: { width: '100%', height: '100%' },
  threeTall: { width: '100%', height: '100%' },
  threeHalf: { width: '100%', height: '100%' },
  grid2x2: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  gridCell: { width: '49.4%', height: 135, position: 'relative' },
  gridImg: { width: '100%', height: '100%' },
  moreOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(6,9,22,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreOverlayTxt: { color: colors.white, fontSize: 22, fontWeight: '900' },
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
  pollQ: { color: colors.white, fontSize: 13, fontWeight: '700' },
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
  pollOptActive: { borderColor: colors.brandBright },
  pollBar: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: 'rgba(168,85,247,0.28)' },
  pollOptText: { color: colors.white, fontSize: 12.5, fontWeight: '600', flex: 1 },
  pollPct: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '800', marginLeft: 8 },
  pollMeta: { color: colors.textMuted, fontSize: 10.5 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 2,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 3 },
  actionText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  modalTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  editInput: {
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 12,
    color: colors.white,
    minHeight: 110,
    textAlignVertical: 'top',
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: 'center' },
  mBtnTxt: { color: colors.white, fontSize: 14, fontWeight: '800' },
  modalBackdropBottom: { flex: 1, backgroundColor: 'rgba(2,6,23,0.75)', justifyContent: 'flex-end' },
  likesSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  likesHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  likerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  likerName: { color: colors.white, fontSize: 14, fontWeight: '700' },
  likerHandle: { color: colors.textMuted, fontSize: 12 },
  optionsSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    gap: 4,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: 8,
  },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  optTxt: { color: colors.white, fontSize: 15, fontWeight: '700' },
  optCancelBtn: {
    marginTop: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  optCancelTxt: { color: colors.textSecondary, fontSize: 14.5, fontWeight: '800' },
});
