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
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import {
  fetchUserById,
  sendChatMessage,
  subscribeToChatMessages,
  type ChatMessage,
} from '../../src/lib/services';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { colors } from '../../src/theme/colors';

export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!id || !profile?.uid) return;
    void getDoc(doc(db, 'chats', id)).then((snap) => {
      if (!snap.exists()) return;
      const participants = (snap.data().participants || []) as string[];
      const other = participants.find((uid) => uid !== profile.uid);
      if (other) {
        void fetchUserById(other).then(setPartner);
      }
      void updateDoc(doc(db, 'chats', id), { [`unreadCount.${profile.uid}`]: 0 }).catch(() => {});
    });

    const unsub = subscribeToChatMessages(id, (msgs) => {
      setMessages(msgs);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => unsub();
  }, [id, profile?.uid]);

  const handleSend = async (imageUri?: string) => {
    if (!id || !profile || (!text.trim() && !imageUri) || sending) return;
    setSending(true);
    const body = text;
    setText('');
    try {
      await sendChatMessage({
        chatId: id,
        sender: profile,
        recipientId: partner?.uid,
        text: body,
        imageUri,
      });
    } finally {
      setSending(false);
    }
  };

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await handleSend(res.assets[0].uri);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Pressable
          style={styles.partnerWrap}
          onPress={() => partner && router.push(`/user/${partner.uid}`)}
        >
          <Avatar uri={partner?.avatar} name={partner?.fullName || 'Chat'} size={36} />
          <View>
            <Text style={styles.partnerName}>{partner?.fullName || 'Conversation'}</Text>
            <Text style={styles.partnerSub}>@{partner?.username || 'member'}</Text>
          </View>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.senderId === profile?.uid;
            return (
              <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                {item.mediaUrl && (
                  <Image
                    source={{ uri: item.mediaUrl }}
                    style={styles.msgImg}
                    contentFit="cover"
                  />
                )}
                {Boolean(item.text) && <Text style={styles.msgText}>{item.text}</Text>}
              </View>
            );
          }}
        />

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <Pressable style={styles.iconBtn} onPress={handlePickPhoto}>
            <Ionicons name="image-outline" size={22} color={colors.emerald} />
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder="Message..."
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={setText}
          />
          <Pressable
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.45 }]}
            onPress={() => handleSend()}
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
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 6 },
  partnerWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  partnerName: { color: colors.white, fontSize: 15.5, fontWeight: '800' },
  partnerSub: { color: colors.textMuted, fontSize: 12 },
  list: { padding: 14, gap: 8 },
  bubble: { maxWidth: '78%', borderRadius: 18, padding: 11, gap: 6 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.brand, borderBottomRightRadius: 4 },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  msgImg: { width: 210, height: 160, borderRadius: 12 },
  msgText: { color: colors.white, fontSize: 14.5, lineHeight: 20 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  iconBtn: { padding: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: colors.white,
    fontSize: 14.5,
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
