import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { db } from '../../src/lib/firebase';
import { addCommentToPost, type Post } from '../../src/lib/services';
import { useAuthStore } from '../../src/store/useAuthStore';
import { PostCard } from '../../src/components/PostCard';
import { Avatar } from '../../src/components/Avatar';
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
    await addCommentToPost(post, profile, text);
    setText('');
    setSending(false);
  };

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
          <ScrollView contentContainerStyle={styles.scroll}>
            <PostCard post={post} />

            <Text style={styles.commentHeading}>
              Comments ({(post.comments || []).length})
            </Text>

            {(post.comments || []).map((c) => (
              <View key={c.id} style={styles.commentCard}>
                <Avatar uri={c.userAvatar} name={c.userName} size={34} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.cName}>{c.userName}</Text>
                    <Text style={styles.cTime}>{timeAgo(c.createdAt)}</Text>
                  </View>
                  <Text style={styles.cText}>{c.text}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={styles.input}
            placeholder="Write a comment..."
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={setText}
          />
          <Pressable
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.45 }]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
          >
            <Ionicons name="send" size={18} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  scroll: { padding: 14, gap: 12, paddingBottom: 24 },
  commentHeading: { color: colors.white, fontSize: 14.5, fontWeight: '800', marginTop: 4 },
  commentCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.card,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cName: { color: colors.white, fontSize: 13.5, fontWeight: '700' },
  cTime: { color: colors.textDim, fontSize: 11 },
  cText: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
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
