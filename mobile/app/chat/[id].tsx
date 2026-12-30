import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  deleteChatMessageForEveryone,
  deleteChatMessageForMe,
  editChatMessage,
  fetchAllUsers,
  fetchUserById,
  forwardChatMessage,
  markChatMessagesRead,
  sendChatMessage,
  setChatTypingStatus,
  subscribeToChatMessages,
  subscribeToUserChats,
  toggleMessageReaction,
  type ChatMessage,
  type ChatThread,
} from '../../src/lib/services';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { VoiceNotePlayer } from '../../src/components/VoiceNotePlayer';
import { ImageViewerModal } from '../../src/components/ImageViewerModal';
import { colors } from '../../src/theme/colors';
import { isUserActuallyOnline, isVerifiedUser } from '../../src/lib/age';
import { saveMediaToGallery } from '../../src/lib/download';

export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);
  const [myChats, setMyChats] = useState<ChatThread[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const REACTIONS = ['❤️', '👍', '😂', '🔥', '😮', '🙏'];

  // Voice Note Recorder
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    if (!isRecording) {
      setRecordSecs(0);
      return;
    }
    const timer = setInterval(() => setRecordSecs((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (!id || !profile?.uid) return;
    let loadedPartner = false;
    const unsubChat = onSnapshot(doc(db, 'chats', id), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const participants = (data.participants || []) as string[];
      const other = participants.find((uid) => uid !== profile.uid);
      if (other && !loadedPartner) {
        loadedPartner = true;
        void fetchUserById(other).then(setPartner);
      }
      if (other && data.typingStatus) {
        setPartnerTyping(Boolean(data.typingStatus[other]));
      }
    });

    const unsub = subscribeToChatMessages(id, (msgs) => {
      setMessages(msgs);
      void markChatMessagesRead(id, profile.uid, msgs);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => {
      unsubChat();
      unsub();
      if (id && profile?.uid) void setChatTypingStatus(id, profile.uid, false);
    };
  }, [id, profile?.uid]);

  useEffect(() => {
    if (!forwardMsg || !profile?.uid) return;
    const unsub = subscribeToUserChats(profile.uid, setMyChats);
    void fetchAllUsers().then((list) => {
      const m: Record<string, UserProfile> = {};
      list.forEach((u) => { m[u.uid] = u; });
      setUsersMap(m);
    });
    return () => unsub();
  }, [forwardMsg, profile?.uid]);

  const handleTextInputChange = (val: string) => {
    setText(val);
    if (!id || !profile?.uid) return;
    void setChatTypingStatus(id, profile.uid, val.trim().length > 0);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (id && profile?.uid) void setChatTypingStatus(id, profile.uid, false);
    }, 3000);
  };

  const visibleMessages = messages.filter(
    (m) => !(profile?.uid && m.deletedForMe?.includes(profile.uid))
  );

  const handleSend = async (media?: {
    imageUri?: string;
    audioUri?: string;
    documentUri?: string;
    documentName?: string;
    documentMime?: string;
  }) => {
    if (!id || !profile || sending) return;

    if (editingMsg && !media) {
      const clean = text.trim();
      if (!clean) return;
      setSending(true);
      try {
        await editChatMessage(id, editingMsg.id, clean);
        setEditingMsg(null);
        setText('');
      } finally {
        setSending(false);
      }
      return;
    }

    if (!text.trim() && !media?.imageUri && !media?.audioUri && !media?.documentUri) return;
    setSending(true);
    const body = text;
    const reply = replyTo;
    setText('');
    setReplyTo(null);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await sendChatMessage({
        chatId: id,
        sender: profile,
        recipientId: partner?.uid,
        text: body,
        imageUri: media?.imageUri,
        audioUri: media?.audioUri,
        documentUri: media?.documentUri,
        documentName: media?.documentName,
        documentMime: media?.documentMime,
        replyToId: reply?.id,
        replyToText: reply
          ? reply.type === 'image'
            ? '📷 Photo'
            : reply.type === 'audio'
              ? '🎤 Voice note'
              : reply.type === 'document'
                ? `📎 ${reply.documentName || 'Document'}`
                : reply.text?.slice(0, 70)
          : undefined,
      });
    } catch (err) {
      Alert.alert('Send Failed', (err as Error).message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handlePickDocument = async () => {
    setAttachOpen(false);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const file = res.assets[0];
        if (file.size && file.size > 15 * 1024 * 1024) {
          Alert.alert('File Too Large', 'Please choose a file smaller than 15 MB.');
          return;
        }
        await handleSend({
          documentUri: file.uri,
          documentName: file.name || 'document',
          documentMime: file.mimeType || 'application/octet-stream',
        });
      }
    } catch (err) {
      Alert.alert('Document Error', (err as Error).message || 'Could not attach document.');
    }
  };

  const handlePickPhoto = async (useCamera: boolean) => {
    setAttachOpen(false);
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please grant access to attach photos.');
      return;
    }
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.78 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.78 });
    if (!res.canceled && res.assets[0]?.uri) {
      await handleSend({ imageUri: res.assets[0].uri });
    }
  };

  const toggleVoiceNote = async () => {
    if (isRecording) {
      try {
        await recorder.stop();
        const uri = recorder.uri;
        setIsRecording(false);
        if (uri) {
          await handleSend({ audioUri: uri });
        }
      } catch {
        setIsRecording(false);
      }
      return;
    }

    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Microphone Needed', 'Allow microphone access to send voice notes.');
      return;
    }
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
    } catch {
      Alert.alert('Recording Error', 'Could not start recording.');
    }
  };

  const cancelVoiceNote = async () => {
    try {
      await recorder.stop();
    } catch {
      // ignore
    }
    setIsRecording(false);
  };

  const handleMessageOptions = (msg: ChatMessage) => {
    if (!id || !profile || msg.isDeleted) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedMsg(msg);
  };

  const renderTicks = (msg: ChatMessage) => {
    if (msg.isDeleted) return null;
    if (msg.status === 'read') {
      return <Ionicons name="checkmark-done" size={14} color={colors.cyan} />;
    }
    if (msg.status === 'delivered') {
      return <Ionicons name="checkmark-done" size={14} color="rgba(255,255,255,0.72)" />;
    }
    return <Ionicons name="checkmark" size={14} color="rgba(255,255,255,0.68)" />;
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
          <View>
            <Avatar uri={partner?.avatar} name={partner?.fullName || 'Chat'} size={36} />
            {isUserActuallyOnline(partner) && <View style={styles.onlineDot} />}
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.partnerName}>{partner?.fullName || 'Conversation'}</Text>
              {isVerifiedUser(partner) && (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={partner?.subscriptionTier === 'elite' ? colors.amber : colors.cyan}
                />
              )}
            </View>
            <Text style={styles.partnerSub}>
              {partnerTyping
                ? 'typing...'
                : isUserActuallyOnline(partner)
                  ? 'Online now'
                  : `@${partner?.username || 'member'}`}
            </Text>
          </View>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={visibleMessages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.senderId === profile?.uid;
            return (
              <Pressable
                onPress={() => handleMessageOptions(item)}
                onLongPress={() => handleMessageOptions(item)}
                delayLongPress={240}
                style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}
              >
                {Boolean(item.replyToText) && !item.isDeleted && (
                  <View style={[styles.replyQuote, mine && styles.replyQuoteMine]}>
                    <Text style={styles.replyQuoteText} numberOfLines={2}>
                      {item.replyToText}
                    </Text>
                  </View>
                )}

                {item.type === 'image' && Boolean(item.mediaUrl) && !item.isDeleted && (
                  <Pressable onPress={() => setViewerUrl(item.mediaUrl!)}>
                    <Image
                      source={{ uri: item.mediaUrl }}
                      style={styles.msgImg}
                      contentFit="cover"
                    />
                  </Pressable>
                )}

                {item.type === 'audio' && Boolean(item.mediaUrl) && !item.isDeleted && (
                  <VoiceNotePlayer url={item.mediaUrl!} compact isMine={mine} />
                )}

                {item.type === 'document' && Boolean(item.mediaUrl) && !item.isDeleted && (
                  <Pressable
                    style={styles.docRow}
                    onPress={() => void Linking.openURL(item.mediaUrl!)}
                  >
                    <Ionicons name="document-text" size={20} color={colors.white} />
                    <Text style={styles.docName} numberOfLines={1}>
                      {item.documentName || 'Attachment'}
                    </Text>
                  </Pressable>
                )}

                {Boolean(item.text) && (
                  <Text style={[styles.msgText, item.isDeleted && styles.deletedText]}>
                    {item.text}
                  </Text>
                )}

                <View style={styles.metaRow}>
                  {item.isEdited && !item.isDeleted && (
                    <Text style={styles.editedLbl}>edited</Text>
                  )}
                  {mine && renderTicks(item)}
                </View>

                {item.reactions && Object.keys(item.reactions).length > 0 && !item.isDeleted && (
                  <View style={styles.reactRow}>
                    {Object.entries(item.reactions)
                      .filter(([, uids]) => Array.isArray(uids) && uids.length > 0)
                      .map(([emoji, uids]) => (
                        <Pressable
                          key={emoji}
                          style={styles.reactPill}
                          onPress={() =>
                            id &&
                            profile &&
                            void toggleMessageReaction(id, item.id, profile.uid, emoji, uids.includes(profile.uid))
                          }
                        >
                          <Text style={styles.reactTxt}>
                            {emoji} {uids.length}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                )}
              </Pressable>
            );
          }}
        />

        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) && (
          <View style={styles.contextBanner}>
            <Ionicons
              name={editingMsg ? 'pencil' : 'return-up-back'}
              size={16}
              color={colors.brandBright}
            />
            <Text style={styles.contextText} numberOfLines={1}>
              {editingMsg
                ? `Editing: ${editingMsg.text}`
                : `Replying to: ${replyTo?.text || 'Attachment'}`}
            </Text>
            <Pressable
              onPress={() => {
                setReplyTo(null);
                setEditingMsg(null);
                if (editingMsg) setText('');
              }}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        )}

        {/* Composer Bar with Attachment Sheet (+), Voice Note Mic & Send */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          {isRecording ? (
            <View style={styles.recordingBar}>
              <Pressable onPress={() => void cancelVoiceNote()} style={styles.iconBtn}>
                <Ionicons name="trash-outline" size={20} color={colors.rose} />
              </Pressable>
              <View style={styles.recDot} />
              <Text style={styles.recText}>Recording voice note... {recordSecs}s</Text>
              <Pressable style={styles.sendBtn} onPress={() => void toggleVoiceNote()}>
                <Ionicons name="send" size={17} color={colors.white} />
              </Pressable>
            </View>
          ) : (
            <>
              <Pressable style={styles.iconBtn} onPress={() => setAttachOpen(true)}>
                <Ionicons name="add-circle-outline" size={24} color={colors.brandBright} />
              </Pressable>
              <TextInput
                style={styles.input}
                placeholder={editingMsg ? 'Update message...' : 'Message...'}
                placeholderTextColor={colors.textDim}
                value={text}
                onChangeText={handleTextInputChange}
                multiline
              />
              {text.trim() ? (
                <Pressable
                  style={[styles.sendBtn, sending && { opacity: 0.5 }]}
                  onPress={() => void handleSend()}
                  disabled={sending}
                >
                  <Ionicons name={editingMsg ? 'checkmark' : 'send'} size={18} color={colors.white} />
                </Pressable>
              ) : (
                <Pressable
                  style={[styles.micBtn, sending && { opacity: 0.5 }]}
                  onPress={() => void toggleVoiceNote()}
                  disabled={sending}
                >
                  <Ionicons name="mic" size={19} color={colors.white} />
                </Pressable>
              )}
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Attachment Modal */}
      <Modal visible={attachOpen} transparent animationType="fade">
        <Pressable style={styles.attachBackdrop} onPress={() => setAttachOpen(false)}>
          <View style={[styles.attachSheet, { paddingBottom: insets.bottom + 18 }]}>
            <Text style={styles.attachTitle}>Attach Media</Text>
            <View style={styles.attachRow}>
              <Pressable style={styles.attachItem} onPress={() => void handlePickPhoto(false)}>
                <View style={[styles.attachIcon, { backgroundColor: colors.emeraldSoft }]}>
                  <Ionicons name="images" size={22} color={colors.emerald} />
                </View>
                <Text style={styles.attachLbl}>Gallery</Text>
              </Pressable>
              <Pressable style={styles.attachItem} onPress={() => void handlePickPhoto(true)}>
                <View style={[styles.attachIcon, { backgroundColor: colors.cyanSoft }]}>
                  <Ionicons name="camera" size={22} color={colors.cyan} />
                </View>
                <Text style={styles.attachLbl}>Camera</Text>
              </Pressable>
              <Pressable
                style={styles.attachItem}
                onPress={() => void handlePickDocument()}
              >
                <View style={[styles.attachIcon, { backgroundColor: colors.amberSoft }]}>
                  <Ionicons name="document-text" size={22} color={colors.amber} />
                </View>
                <Text style={styles.attachLbl}>Document</Text>
              </Pressable>
              <Pressable
                style={styles.attachItem}
                onPress={() => {
                  setAttachOpen(false);
                  void toggleVoiceNote();
                }}
              >
                <View style={[styles.attachIcon, { backgroundColor: colors.roseSoft }]}>
                  <Ionicons name="mic" size={22} color={colors.rose} />
                </View>
                <Text style={styles.attachLbl}>Voice Note</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>

      {viewerUrl && (
        <ImageViewerModal
          visible={Boolean(viewerUrl)}
          images={[viewerUrl]}
          initialIndex={0}
          onClose={() => setViewerUrl(null)}
        />
      )}

      {/* Message Options Bottom Sheet (opens on BOTH tap AND long-press!) */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedMsg(null)}
      >
        <Pressable style={styles.attachBackdrop} onPress={() => setSelectedMsg(null)}>
          <View style={[styles.attachSheet, { paddingBottom: insets.bottom + 18, gap: 6 }]}>
            <Text style={styles.attachTitle}>Message Options</Text>
            {selectedMsg && profile && id && (
              <>
                <View style={styles.reactPicker}>
                  {REACTIONS.map((emoji) => {
                    const already = Boolean(selectedMsg.reactions?.[emoji]?.includes(profile.uid));
                    return (
                      <Pressable
                        key={emoji}
                        style={[styles.reactPickBtn, already && { backgroundColor: colors.brandSoft }]}
                        onPress={() => {
                          const mid = selectedMsg.id;
                          setSelectedMsg(null);
                          void Haptics.selectionAsync();
                          void toggleMessageReaction(id, mid, profile.uid, emoji, already);
                        }}
                      >
                        <Text style={{ fontSize: 21 }}>{emoji}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  style={styles.optRow}
                  onPress={() => {
                    const m = selectedMsg;
                    setSelectedMsg(null);
                    setEditingMsg(null);
                    setReplyTo(m);
                  }}
                >
                  <Ionicons name="return-up-back" size={19} color={colors.cyan} />
                  <Text style={styles.optTxt}>Reply</Text>
                </Pressable>
                <Pressable
                  style={styles.optRow}
                  onPress={() => {
                    const m = selectedMsg;
                    setSelectedMsg(null);
                    setForwardMsg(m);
                  }}
                >
                  <Ionicons name="arrow-redo-outline" size={19} color={colors.brandBright} />
                  <Text style={styles.optTxt}>Forward Message</Text>
                </Pressable>
                {selectedMsg.type === 'image' && Boolean(selectedMsg.mediaUrl) && (
                  <>
                    <Pressable
                      style={styles.optRow}
                      onPress={() => {
                        const url = selectedMsg.mediaUrl!;
                        setSelectedMsg(null);
                        setViewerUrl(url);
                      }}
                    >
                      <Ionicons name="expand-outline" size={19} color={colors.brandBright} />
                      <Text style={styles.optTxt}>View Fullscreen / Zoom</Text>
                    </Pressable>
                    <Pressable
                      style={styles.optRow}
                      onPress={() => {
                        const url = selectedMsg.mediaUrl!;
                        setSelectedMsg(null);
                        void saveMediaToGallery(url, 'image');
                      }}
                    >
                      <Ionicons name="download-outline" size={19} color={colors.emerald} />
                      <Text style={styles.optTxt}>Download Picture</Text>
                    </Pressable>
                  </>
                )}
                {selectedMsg.senderId === profile.uid && selectedMsg.type === 'text' && (
                  <Pressable
                    style={styles.optRow}
                    onPress={() => {
                      const m = selectedMsg;
                      setSelectedMsg(null);
                      setReplyTo(null);
                      setEditingMsg(m);
                      setText(m.text || '');
                    }}
                  >
                    <Ionicons name="pencil-outline" size={19} color={colors.amber} />
                    <Text style={styles.optTxt}>Edit Message</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.optRow}
                  onPress={() => {
                    const mid = selectedMsg.id;
                    setSelectedMsg(null);
                    void deleteChatMessageForMe(id, mid, profile.uid);
                  }}
                >
                  <Ionicons name="trash-outline" size={19} color={colors.rose} />
                  <Text style={[styles.optTxt, { color: colors.rose }]}>Delete for Me</Text>
                </Pressable>
                {selectedMsg.senderId === profile.uid && (
                  <Pressable
                    style={styles.optRow}
                    onPress={() => {
                      const mid = selectedMsg.id;
                      setSelectedMsg(null);
                      void deleteChatMessageForEveryone(id, mid);
                    }}
                  >
                    <Ionicons name="trash" size={19} color={colors.rose} />
                    <Text style={[styles.optTxt, { color: colors.rose }]}>Delete for Everyone</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        </Pressable>
      </Modal>

      {/* Forward Message Modal */}
      <Modal
        visible={Boolean(forwardMsg)}
        transparent
        animationType="slide"
        onRequestClose={() => setForwardMsg(null)}
      >
        <Pressable style={styles.attachBackdrop} onPress={() => setForwardMsg(null)}>
          <View style={[styles.attachSheet, { paddingBottom: insets.bottom + 18, maxHeight: '65%' }]}>
            <Text style={styles.attachTitle}>Forward to Conversation</Text>
            <FlatList
              data={myChats.filter((c) => c.id !== id)}
              keyExtractor={(c) => c.id}
              renderItem={({ item: chat }) => {
                const otherUid = chat.participants.find((p) => p !== profile?.uid) || '';
                const u = usersMap[otherUid];
                return (
                  <Pressable
                    style={styles.optRow}
                    onPress={async () => {
                      if (!profile || !forwardMsg) return;
                      const m = forwardMsg;
                      setForwardMsg(null);
                      await forwardChatMessage(chat.id, profile, m, otherUid);
                      Alert.alert('Forwarded', `Sent to ${u?.fullName || 'chat'}.`);
                    }}
                  >
                    <Avatar uri={u?.avatar} name={u?.fullName || 'Member'} size={34} />
                    <Text style={styles.optTxt}>{u?.fullName || 'Conversation'}</Text>
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 16 }}>
                  No other chats available.
                </Text>
              }
            />
          </View>
        </Pressable>
      </Modal>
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
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.emerald,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  partnerName: { color: colors.white, fontSize: 15, fontWeight: '800' },
  partnerSub: { color: colors.textMuted, fontSize: 11.5 },
  list: { padding: 12, gap: 7 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 11, paddingVertical: 8, gap: 5 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.brand, borderBottomRightRadius: 4 },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  replyQuote: {
    borderLeftWidth: 2.5,
    borderLeftColor: colors.cyan,
    paddingLeft: 7,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 5,
  },
  replyQuoteMine: { borderLeftColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(0,0,0,0.16)' },
  replyQuoteText: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5 },
  msgImg: { width: 205, height: 155, borderRadius: 11 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  docName: { color: colors.white, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  msgText: { color: colors.white, fontSize: 14, lineHeight: 19 },
  deletedText: { fontStyle: 'italic', color: 'rgba(255,255,255,0.6)' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  editedLbl: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontStyle: 'italic' },
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.borderBrand,
  },
  contextText: { flex: 1, color: colors.textSecondary, fontSize: 12.5 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  recordingBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.roseSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
  },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.rose },
  recText: { flex: 1, color: colors.white, fontSize: 13, fontWeight: '700' },
  iconBtn: { padding: 6 },
  input: {
    flex: 1,
    backgroundColor: colors.input,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    maxHeight: 96,
    color: colors.white,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.7)', justifyContent: 'flex-end' },
  attachSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  attachTitle: { color: colors.white, fontSize: 16, fontWeight: '800', marginBottom: 14 },
  attachRow: { flexDirection: 'row', justifyContent: 'space-around' },
  attachItem: { alignItems: 'center', gap: 7 },
  attachIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachLbl: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  optTxt: { color: colors.white, fontSize: 14.5, fontWeight: '700' },
  reactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 },
  reactPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  reactTxt: { color: colors.white, fontSize: 11, fontWeight: '700' },
  reactPicker: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    marginBottom: 4,
    backgroundColor: colors.card,
    borderRadius: 14,
  },
  reactPickBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
