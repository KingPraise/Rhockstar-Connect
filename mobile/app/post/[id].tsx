import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { collection, doc, getDocs, limit, onSnapshot, query, where } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  addCommentToPost,
  deleteCommentOnPost,
  fetchAllUsers,
  normalizeComment,
  toggleCommentVisibility,
  updateCommentOnPost,
  type Post,
  type PostComment,
} from '../../src/lib/services';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { PostCard } from '../../src/components/PostCard';
import { Avatar } from '../../src/components/Avatar';
import { ReportModal } from '../../src/components/ReportModal';
import { timeAgo } from '../../src/lib/age';
import { colors } from '../../src/theme/colors';

interface CommentNode {
  raw: PostComment;
  norm: ReturnType<typeof normalizeComment>;
  children: CommentNode[];
}

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [activeComment, setActiveComment] = useState<PostComment | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; userId: string } | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, 'posts', id), (snap) => {
      if (snap.exists()) {
        setPost({ id: snap.id, ...snap.data() } as Post);
      } else {
        setPost(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [id]);

  const handleTextChange = (val: string) => {
    setText(val);
    const match = val.match(/(^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionQuery(match[2].toLowerCase());
      if (allUsers.length === 0) {
        void fetchAllUsers().then(setAllUsers);
      }
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (user: UserProfile) => {
    setText((prev) => prev.replace(/@([a-zA-Z0-9_]*)$/, `@${user.username} `));
    setMentionQuery(null);
  };

  const mentionSuggestions =
    mentionQuery === null
      ? []
      : allUsers
          .filter(
            (u) =>
              u.uid !== profile?.uid &&
              u.username &&
              (u.username.toLowerCase().includes(mentionQuery) ||
                u.fullName?.toLowerCase().includes(mentionQuery))
          )
          .slice(0, 5);

  const openMentionHandle = async (handle: string) => {
    const clean = handle.replace(/^@/, '').toLowerCase();
    const snap = await getDocs(
      query(collection(db, 'users'), where('username', '==', clean), limit(1))
    ).catch(() => null);
    if (snap && !snap.empty) {
      router.push(`/user/${snap.docs[0].id}`);
    }
  };

  const renderCommentText = (body: string) => {
    const parts = body.split(/(@[a-zA-Z0-9_]+)/g);
    return (
      <Text style={styles.cText}>
        {parts.map((p, idx) =>
          /^@[a-zA-Z0-9_]+$/.test(p) ? (
            <Text
              key={`${p}-${idx}`}
              style={{ color: colors.cyan, fontWeight: '800' }}
              onPress={() => void openMentionHandle(p)}
            >
              {p}
            </Text>
          ) : (
            p
          )
        )}
      </Text>
    );
  };

  const handleSend = async () => {
    if (!profile) {
      promptGuestAuth('comment on posts');
      return;
    }
    if (!post || !text.trim() || sending) return;
    setSending(true);
    try {
      if (editingId) {
        await updateCommentOnPost(post.id, editingId, text);
        setEditingId(null);
      } else {
        await addCommentToPost(post, profile, text, replyTo?.id);
        setReplyTo(null);
      }
      setText('');
      setMentionQuery(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err) {
      Alert.alert('Comment Blocked', (err as Error).message || 'Could not post comment.');
    } finally {
      setSending(false);
    }
  };

  const isPostModerator = Boolean(
    profile && post && (profile.uid === post.userId || profile.role === 'admin')
  );

  const visibleComments = useMemo(() => {
    const list = post?.comments || [];
    return list.filter((raw) => !raw.isHidden || isPostModerator || raw.userId === profile?.uid);
  }, [post?.comments, isPostModerator, profile?.uid]);

  const commentTree = useMemo(() => {
    const nodes = new Map<string, CommentNode>();
    const roots: CommentNode[] = [];
    visibleComments.forEach((raw) => {
      const norm = normalizeComment(raw);
      nodes.set(norm.id, { raw, norm, children: [] });
    });
    nodes.forEach((node) => {
      const parentId = node.norm.replyToId;
      if (parentId && nodes.has(parentId) && parentId !== node.norm.id) {
        nodes.get(parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }, [visibleComments]);

  const toggleCollapse = (cid: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  };

  const renderNode = (node: CommentNode, depth = 0): React.ReactNode => {
    const { raw, norm: c, children } = node;
    const isCollapsed = collapsedIds.has(c.id);
    const indent = Math.min(depth, 4) * 18;

    return (
      <View key={c.id} style={{ gap: 6 }}>
        <Pressable
          onPress={() => {
            if (!profile) {
              promptGuestAuth('interact with comments');
              return;
            }
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveComment(raw);
          }}
          style={[
            styles.commentCard,
            depth > 0 && { marginLeft: indent, borderLeftWidth: 2, borderLeftColor: colors.brandBright },
            raw.isHidden && { opacity: 0.55 },
          ]}
        >
          <Pressable onPress={() => router.push(`/user/${c.userId}`)}>
            <Avatar uri={c.avatar} name={c.name} size={depth > 0 ? 29 : 34} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <View style={styles.cHead}>
              <Pressable
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}
                onPress={() => router.push(`/user/${c.userId}`)}
              >
                <Text style={styles.cName} numberOfLines={1}>{c.name}</Text>
                {(c.tier === 'pro' || c.tier === 'elite') && (
                  <Ionicons
                    name="checkmark-circle"
                    size={12}
                    color={c.tier === 'elite' ? colors.amber : colors.cyan}
                  />
                )}
                <Text style={styles.cTime}>{timeAgo(c.createdAt)}</Text>
                {raw.isHidden && (
                  <Text style={{ color: colors.amber, fontSize: 10, fontWeight: '800' }}>• Hidden</Text>
                )}
              </Pressable>
              <Pressable onPress={() => setActiveComment(raw)} hitSlop={8}>
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.textDim} />
              </Pressable>
            </View>
            {renderCommentText(c.content)}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
              <Pressable
                onPress={() => {
                  if (!profile) {
                    promptGuestAuth('reply to comments');
                    return;
                  }
                  setEditingId(null);
                  setReplyTo({ id: c.id, name: c.name });
                  setText(c.handle ? `@${c.handle} ` : '');
                }}
              >
                <Text style={{ color: colors.brandBright, fontSize: 11.5, fontWeight: '800' }}>Reply</Text>
              </Pressable>

              {children.length > 0 && (
                <Pressable onPress={() => toggleCollapse(c.id)}>
                  <Text style={{ color: colors.cyan, fontSize: 11.5, fontWeight: '800' }}>
                    {isCollapsed
                      ? `View ${children.length} repl${children.length === 1 ? 'y' : 'ies'}`
                      : `Hide repl${children.length === 1 ? 'y' : 'ies'}`}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </Pressable>

        {!isCollapsed && children.map((child) => renderNode(child, depth + 1))}
      </View>
    );
  };

  const activeNorm = activeComment ? normalizeComment(activeComment) : null;
  const canDeleteActive = Boolean(
    activeNorm &&
      profile &&
      post &&
      (activeNorm.userId === profile.uid || profile.role === 'admin' || post.userId === profile.uid)
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Post & Comments</Text>
        <View style={{ width: 34 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brandBright} size="large" />
          </View>
        ) : !post ? (
          <View style={styles.center}>
            <Text style={{ color: colors.textMuted, fontSize: 15 }}>Post not found.</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <PostCard post={post} />

            <Text style={styles.commentHeading}>
              Comments ({visibleComments.length})
            </Text>

            {commentTree.length === 0 ? (
              <Text style={styles.noComments}>No comments yet. Start the conversation!</Text>
            ) : (
              commentTree.map((rootNode) => renderNode(rootNode, 0))
            )}
          </ScrollView>
        )}

        {mentionSuggestions.length > 0 && (
          <View style={styles.mentionPopup}>
            {mentionSuggestions.map((u) => (
              <Pressable key={u.uid} style={styles.mentionRow} onPress={() => insertMention(u)}>
                <Avatar uri={u.avatar} name={u.fullName} size={28} />
                <Text style={{ color: colors.white, fontSize: 13, fontWeight: '700' }}>{u.fullName}</Text>
                <Text style={{ color: colors.cyan, fontSize: 12 }}>@{u.username}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {(editingId || replyTo) && (
          <View style={styles.ctxBanner}>
            <Text style={styles.ctxTxt} numberOfLines={1}>
              {editingId ? 'Editing comment' : `Replying to ${replyTo?.name}`}
            </Text>
            <Pressable
              onPress={() => {
                setEditingId(null);
                setReplyTo(null);
                setText('');
              }}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        )}

        <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={styles.input}
            placeholder={editingId ? 'Update comment...' : 'Write a comment (@ to mention)...'}
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={handleTextChange}
          />
          <Pressable
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.45 }]}
            onPress={() => void handleSend()}
            disabled={!text.trim() || sending}
          >
            <Ionicons name={editingId ? 'checkmark' : 'send'} size={18} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Comment Actions Bottom Sheet */}
      <Modal
        visible={Boolean(activeComment && activeNorm)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveComment(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setActiveComment(null)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{activeNorm?.name}</Text>

            <Pressable
              style={styles.optRow}
              onPress={() => {
                if (!activeNorm) return;
                setActiveComment(null);
                setEditingId(null);
                setReplyTo({ id: activeNorm.id, name: activeNorm.name });
                setText(activeNorm.handle ? `@${activeNorm.handle} ` : '');
              }}
            >
              <Ionicons name="arrow-undo-outline" size={19} color={colors.brandBright} />
              <Text style={styles.optTxt}>Reply</Text>
            </Pressable>

            <Pressable
              style={styles.optRow}
              onPress={() => {
                if (!activeNorm) return;
                const uid = activeNorm.userId;
                setActiveComment(null);
                router.push(`/user/${uid}`);
              }}
            >
              <Ionicons name="person-outline" size={19} color={colors.white} />
              <Text style={styles.optTxt}>View Profile</Text>
            </Pressable>

            {activeNorm?.userId === profile?.uid && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  if (!activeNorm) return;
                  setReplyTo(null);
                  setEditingId(activeNorm.id);
                  setText(activeNorm.content);
                  setActiveComment(null);
                }}
              >
                <Ionicons name="create-outline" size={19} color={colors.white} />
                <Text style={styles.optTxt}>Edit Comment</Text>
              </Pressable>
            )}

            {isPostModerator && activeComment && post && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  const nextHidden = !activeComment.isHidden;
                  const cid = activeNorm!.id;
                  setActiveComment(null);
                  void toggleCommentVisibility(post.id, cid, nextHidden);
                }}
              >
                <Ionicons
                  name={activeComment.isHidden ? 'eye-outline' : 'eye-off-outline'}
                  size={19}
                  color={colors.amber}
                />
                <Text style={styles.optTxt}>
                  {activeComment.isHidden ? 'Unhide Comment' : 'Hide Comment'}
                </Text>
              </Pressable>
            )}

            {canDeleteActive && post && activeNorm && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  const cid = activeNorm.id;
                  setActiveComment(null);
                  Alert.alert('Delete Comment?', 'This cannot be undone.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => void deleteCommentOnPost(post.id, cid),
                    },
                  ]);
                }}
              >
                <Ionicons name="trash-outline" size={19} color={colors.rose} />
                <Text style={[styles.optTxt, { color: colors.rose }]}>Delete Comment</Text>
              </Pressable>
            )}

            {activeNorm && profile && activeNorm.userId !== profile.uid && (
              <Pressable
                style={styles.optRow}
                onPress={() => {
                  const target = { id: activeNorm.id, userId: activeNorm.userId };
                  setActiveComment(null);
                  setReportTarget(target);
                }}
              >
                <Ionicons name="flag-outline" size={19} color={colors.amber} />
                <Text style={styles.optTxt}>Report Comment</Text>
              </Pressable>
            )}

            <Pressable style={styles.cancelBtn} onPress={() => setActiveComment(null)}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {profile && reportTarget && post && (
        <ReportModal
          visible={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetId={`${post.id}_${reportTarget.id}`}
          targetType="post"
          reporterId={profile.uid}
          targetLabel="comment"
          targetUserId={reportTarget.userId}
        />
      )}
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
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 6 },
  title: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 14, gap: 10, paddingBottom: 24 },
  commentHeading: { color: colors.white, fontSize: 14.5, fontWeight: '800', marginTop: 4 },
  noComments: { color: colors.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 16 },
  commentCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.card,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cName: { color: colors.white, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  cTime: { color: colors.textDim, fontSize: 10.5 },
  cText: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  mentionPopup: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderBrand,
    maxHeight: 170,
  },
  mentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  ctxBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.borderBrand,
  },
  ctxTxt: { color: colors.brandBright, fontSize: 12, fontWeight: '700' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: colors.white,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.78)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 26,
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
    marginBottom: 6,
  },
  sheetTitle: { color: colors.white, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  optTxt: { color: colors.white, fontSize: 14.5, fontWeight: '700' },
  cancelBtn: {
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.input,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelTxt: { color: colors.textSecondary, fontSize: 14, fontWeight: '800' },
});
