import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { doc, onSnapshot } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  addCommentToPost,
  deleteCommentOnPost,
  normalizeComment,
  updateCommentOnPost,
  type Post,
  type PostComment,
} from '../../src/lib/services';
import { useAuthStore } from '../../src/store/useAuthStore';
import { PostCard } from '../../src/components/PostCard';
import { Avatar } from '../../src/components/Avatar';
import { ReportModal } from '../../src/components/ReportModal';
import { timeAgo } from '../../src/lib/age';
import { colors } from '../../src/theme/colors';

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
  const [reportTarget, setReportTarget] = useState<string | null>(null);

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

  const handleSend = async () => {
    if (!profile || !post || !text.trim() || sending) return;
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
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } finally {
      setSending(false);
    }
  };

  const openCommentMenu = (raw: PostComment) => {
    if (!profile || !post) return;
    const c = normalizeComment(raw);
    const canModify = c.userId === profile.uid || profile.role === 'admin' || post.userId === profile.uid;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const opts: Array<{ text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }> = [
      {
        text: 'Reply',
        onPress: () => {
          setEditingId(null);
          setReplyTo({ id: c.id, name: c.name });
          setText(c.handle ? `@${c.handle} ` : '');
        },
      },
      {
        text: 'View Profile',
        onPress: () => router.push(`/user/${c.userId}`),
      },
    ];

    if (c.userId === profile.uid) {
      opts.push({
        text: 'Edit Comment',
        onPress: () => {
          setReplyTo(null);
          setEditingId(c.id);
          setText(c.content);
        },
      });
    }

    if (canModify) {
      opts.push({
        text: 'Delete Comment',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Delete Comment?', 'This cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => void deleteCommentOnPost(post.id, c.id),
            },
          ]);
        },
      });
    }

    if (c.userId !== profile.uid) {
      opts.push({
        text: 'Report Comment',
        onPress: () => setReportTarget(c.id),
      });
    }

    opts.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(c.name, undefined, opts);
  };

  const comments = (post?.comments || []).filter((raw) => !raw.isHidden);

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
              Comments ({comments.length})
            </Text>

            {comments.length === 0 ? (
              <Text style={styles.noComments}>No comments yet. Start the conversation!</Text>
            ) : (
              comments.map((raw) => {
                const c = normalizeComment(raw);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => openCommentMenu(raw)}
                    onLongPress={() => openCommentMenu(raw)}
                    style={[styles.commentCard, c.replyToId && styles.replyIndent]}
                  >
                    <Pressable onPress={() => router.push(`/user/${c.userId}`)}>
                      <Avatar uri={c.avatar} name={c.name} size={34} />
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
                        </Pressable>
                        <Pressable onPress={() => openCommentMenu(raw)} hitSlop={8}>
                          <Ionicons name="ellipsis-horizontal" size={16} color={colors.textDim} />
                        </Pressable>
                      </View>
                      <Text style={styles.cText}>{c.content}</Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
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
            placeholder={editingId ? 'Update comment...' : 'Write a comment...'}
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={setText}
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

      {profile && reportTarget && post && (
        <ReportModal
          visible={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetId={`${post.id}_${reportTarget}`}
          targetType="post"
          reporterId={profile.uid}
          targetLabel="comment"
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
  replyIndent: { marginLeft: 26, borderLeftWidth: 2, borderLeftColor: colors.brandBright },
  cHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cName: { color: colors.white, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  cTime: { color: colors.textDim, fontSize: 10.5 },
  cText: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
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
});
