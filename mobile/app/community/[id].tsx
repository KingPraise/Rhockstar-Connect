import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import {
  sendCommunityMessage,
  subscribeToCommunityMessages,
  type ChatMessage,
  type Community,
} from '../../src/lib/services';
import { useAuthStore } from '../../src/store/useAuthStore';
import { colors } from '../../src/theme/colors';

export default function CommunityChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [community, setCommunity] = useState<Community | null>(null);
  const [messages, setMessages] = useState<Array<ChatMessage & { senderName?: string }>>([]);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!id) return;
    void getDoc(doc(db, 'communities', id)).then((snap) => {
      if (snap.exists()) setCommunity({ id: snap.id, ...snap.data() } as Community);
    });
    const unsub = subscribeToCommunityMessages(id, (msgs) => {
      setMessages(msgs);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => unsub();
  }, [id]);

  const blocked = new Set(profile?.blockedUsers || []);
  const visibleMsgs = messages.filter((m) => !blocked.has(m.senderId));

  const handleSend = async () => {
    if (!id || !profile || !text.trim()) return;
    const body = text;
    setText('');
    await sendCommunityMessage(id, profile, body);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {community?.name || 'Community'}
          </Text>
          <Text style={styles.sub}>{community?.category || 'Community Channel'}</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={visibleMsgs}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.senderId === profile?.uid;
            return (
              <View style={[styles.bubble, mine ? styles.mine : styles.other]}>
                {!mine && Boolean(item.senderName) && (
                  <Text style={styles.sender}>{item.senderName}</Text>
                )}
                <Text style={styles.msg}>{item.text}</Text>
              </View>
            );
          }}
        />

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={styles.input}
            placeholder="Message community..."
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={setText}
          />
          <Pressable style={styles.sendBtn} onPress={handleSend} disabled={!text.trim()}>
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
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 6 },
  title: { color: colors.white, fontSize: 16, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 12 },
  list: { padding: 14, gap: 8 },
  bubble: { maxWidth: '80%', borderRadius: 16, padding: 11 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.brand },
  other: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sender: { color: colors.brandBright, fontSize: 11, fontWeight: '800', marginBottom: 3 },
  msg: { color: colors.white, fontSize: 14.5, lineHeight: 20 },
  inputBar: {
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
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: colors.white,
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
