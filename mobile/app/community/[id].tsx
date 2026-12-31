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
import { doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { db } from '../../src/lib/firebase';
import {
  acceptJoinRequest,
  cancelJoinRequest,
  declineJoinRequest,
  deleteCommunityMessage,
  fetchUserById,
  joinCommunity,
  leaveCommunity,
  removeMemberFromCommunity,
  requestToJoinCommunity,
  sendCommunityMessage,
  subscribeToCommunityMessages,
  type ChatMessage,
  type Community,
} from '../../src/lib/services';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { VoiceNotePlayer } from '../../src/components/VoiceNotePlayer';
import { ImageViewerModal } from '../../src/components/ImageViewerModal';
import { colors } from '../../src/theme/colors';

export default function CommunityChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [community, setCommunity] = useState<Community | null>(null);
  const [messages, setMessages] = useState<Array<ChatMessage & { senderName?: string }>>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [membersList, setMembersList] = useState<UserProfile[]>([]);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [requestUsers, setRequestUsers] = useState<UserProfile[]>([]);
  const [msgSheet, setMsgSheet] = useState<(ChatMessage & { senderName?: string }) | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!id) return;
    const unsubComm = onSnapshot(doc(db, 'communities', id), (snap) => {
      if (snap.exists()) setCommunity({ id: snap.id, ...snap.data() } as Community);
    });
    const unsub = subscribeToCommunityMessages(id, (msgs) => {
      setMessages(msgs);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => {
      unsubComm();
      unsub();
    };
  }, [id]);

  useEffect(() => {
    if (!infoOpen || !community?.members?.length) return;
    void Promise.all(community.members.slice(0, 30).map((uid) => fetchUserById(uid))).then((res) =>
      setMembersList(res.filter(Boolean) as UserProfile[])
    );
  }, [infoOpen, community?.members]);

  const isMember = Boolean(profile?.uid && community?.members?.includes(profile.uid));
  const creatorUid = community?.creatorId || community?.createdBy;
  const isCommAdmin = Boolean(
    profile?.uid &&
      (profile.role === 'admin' ||
        creatorUid === profile.uid ||
        community?.admins?.includes(profile.uid))
  );
  const accessType = community?.accessType || 'public';
  const hasRequested = Boolean(profile?.uid && community?.joinRequests?.includes(profile.uid));
  const gated = !isMember && accessType !== 'public' && !isCommAdmin;

  useEffect(() => {
    if (!isCommAdmin || !community?.joinRequests?.length) {
      setRequestUsers([]);
      return;
    }
    void Promise.all(community.joinRequests.slice(0, 20).map((u) => fetchUserById(u))).then((r) =>
      setRequestUsers(r.filter(Boolean) as UserProfile[])
    );
  }, [isCommAdmin, community?.joinRequests?.length]);

  // Mark community read for unread badge tracking
  useEffect(() => {
    if (!id || !profile?.uid || !isMember) return;
    void updateDoc(doc(db, 'communities', id), {
      [`lastReadBy.${profile.uid}`]: serverTimestamp(),
    }).catch(() => {});
  }, [id, profile?.uid, isMember, messages.length]);

  const blocked = new Set(profile?.blockedUsers || []);
  const visibleMsgs = messages.filter((m) => !blocked.has(m.senderId));

  const handleToggleMembership = async () => {
    if (!id || !profile?.uid) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isMember) {
      await leaveCommunity(id, profile.uid);
    } else if (accessType === 'public') {
      await joinCommunity(id, profile.uid);
    } else if (hasRequested) {
      await cancelJoinRequest(id, profile.uid);
    } else {
      await requestToJoinCommunity(id, profile.uid);
      Alert.alert('Request Sent', 'The community admins will review your join request.');
    }
  };

  const handleSend = async (media?: {
    imageUri?: string;
    audioUri?: string;
    documentUri?: string;
    documentName?: string;
    documentMime?: string;
  }) => {
    if (!id || !profile || sending) return;
    if (!text.trim() && !media?.imageUri && !media?.audioUri && !media?.documentUri) return;
    setSending(true);
    const body = replyTo ? `↩️ ${replyTo}\n${text}` : text;
    setText('');
    setReplyTo(null);
    try {
      await sendCommunityMessage(id, profile, body, media);
    } catch (err) {
      Alert.alert('Send Failed', (err as Error).message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const pickPhoto = async (useCamera: boolean) => {
    setAttachOpen(false);
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.78 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.78 });
    if (!res.canceled && res.assets[0]?.uri) {
      await handleSend({ imageUri: res.assets[0].uri });
    }
  };

  const pickDoc = async () => {
    setAttachOpen(false);
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!res.canceled && res.assets?.[0]) {
      const f = res.assets[0];
      await handleSend({ documentUri: f.uri, documentName: f.name, documentMime: f.mimeType || undefined });
    }
  };

  const toggleVoice = async () => {
    if (isRecording) {
      try {
        await recorder.stop();
        const uri = recorder.uri;
        setIsRecording(false);
        if (uri) await handleSend({ audioUri: uri });
      } catch {
        setIsRecording(false);
      }
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) return;
    await recorder.prepareToRecordAsync();
    recorder.record();
    setIsRecording(true);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => setInfoOpen(true)}>
          <Text style={styles.title} numberOfLines={1}>
            {community?.name || 'Community'}
          </Text>
          <Text style={styles.sub}>
            {community?.membersCount || community?.members?.length || 1} members • Tap for info
          </Text>
        </Pressable>
        <Pressable
          style={[styles.joinBtn, isMember && styles.leaveBtn]}
          onPress={() => void handleToggleMembership()}
        >
          <Text style={[styles.joinTxt, isMember && { color: colors.textSecondary }]}>
            {isMember ? 'Joined' : accessType === 'public' ? 'Join' : hasRequested ? 'Requested' : 'Request'}
          </Text>
        </Pressable>
      </View>

      {gated ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
          <Ionicons name="lock-closed" size={46} color={colors.amber} />
          <Text style={{ color: colors.white, fontSize: 19, fontWeight: '900', textAlign: 'center' }}>
            {accessType === 'locked' ? 'Locked Community' : 'Private Community'}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 13.5, textAlign: 'center', lineHeight: 20 }}>
            {community?.description || 'Request to join to read and send messages in this community.'}
          </Text>
          <Pressable style={[styles.joinBtn, { paddingHorizontal: 22, paddingVertical: 11 }]} onPress={() => void handleToggleMembership()}>
            <Text style={styles.joinTxt}>{hasRequested ? 'Cancel Join Request' : 'Request to Join'}</Text>
          </Pressable>
        </View>
      ) : (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={visibleMsgs}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.senderId === profile?.uid;
            const isCreator = item.senderId === creatorUid;
            const isMod = community?.admins?.includes(item.senderId);
            return (
              <Pressable
                onLongPress={() => setMsgSheet(item)}
                onPress={() => setMsgSheet(item)}
                style={[styles.bubble, mine ? styles.mine : styles.other]}
              >
                {!mine && Boolean(item.senderName) && (
                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                    onPress={() => router.push(`/user/${item.senderId}`)}
                  >
                    <Text style={styles.sender}>{item.senderName}</Text>
                    {(isCreator || isMod) && (
                      <Text style={{ color: colors.amber, fontSize: 9, fontWeight: '900' }}>
                        {isCreator ? 'CREATOR' : 'MOD'}
                      </Text>
                    )}
                  </Pressable>
                )}
                {item.type === 'image' && Boolean(item.mediaUrl) && (
                  <Pressable onPress={() => setViewerUrl(item.mediaUrl!)}>
                    <Image source={{ uri: item.mediaUrl }} style={styles.img} contentFit="cover" />
                  </Pressable>
                )}
                {item.type === 'audio' && Boolean(item.mediaUrl) && (
                  <VoiceNotePlayer url={item.mediaUrl!} compact isMine={mine} />
                )}
                {item.type === 'document' && Boolean(item.mediaUrl) && (
                  <Pressable style={styles.docRow} onPress={() => void Linking.openURL(item.mediaUrl!)}>
                    <Ionicons name="document-text" size={18} color={colors.white} />
                    <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>
                      {item.documentName || 'Document'}
                    </Text>
                  </Pressable>
                )}
                {Boolean(item.text) && <Text style={styles.msg}>{item.text}</Text>}
              </Pressable>
            );
          }}
        />

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <Pressable style={{ padding: 6 }} onPress={() => setAttachOpen(true)}>
            <Ionicons name="add-circle-outline" size={24} color={colors.brandBright} />
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder={isRecording ? 'Recording voice note...' : 'Message community...'}
            placeholderTextColor={colors.textDim}
            value={text}
            onChangeText={setText}
            editable={!isRecording}
          />
          {text.trim() ? (
            <Pressable style={styles.sendBtn} onPress={() => void handleSend()} disabled={sending}>
              <Ionicons name="send" size={18} color={colors.white} />
            </Pressable>
          ) : (
            <Pressable
              style={[styles.sendBtn, { backgroundColor: isRecording ? colors.rose : colors.cyan }]}
              onPress={() => void toggleVoice()}
            >
              <Ionicons name={isRecording ? 'stop' : 'mic'} size={18} color={colors.white} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
      )}

      {/* Message Actions Sheet */}
      <Modal visible={Boolean(msgSheet)} transparent animationType="slide" onRequestClose={() => setMsgSheet(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMsgSheet(null)}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
            <Text style={styles.sheetTitle}>Message Options</Text>
            <Pressable
              style={styles.memberRow}
              onPress={() => {
                setReplyTo((msgSheet?.text || '').slice(0, 60));
                setMsgSheet(null);
              }}
            >
              <Ionicons name="arrow-undo-outline" size={19} color={colors.brandBright} />
              <Text style={{ color: colors.white, fontSize: 14.5, fontWeight: '700' }}>Reply</Text>
            </Pressable>
            <Pressable
              style={styles.memberRow}
              onPress={async () => {
                await Clipboard.setStringAsync(msgSheet?.text || '');
                setMsgSheet(null);
              }}
            >
              <Ionicons name="copy-outline" size={19} color={colors.white} />
              <Text style={{ color: colors.white, fontSize: 14.5, fontWeight: '700' }}>Copy Text</Text>
            </Pressable>
            {(msgSheet?.senderId === profile?.uid || isCommAdmin) && (
              <Pressable
                style={styles.memberRow}
                onPress={async () => {
                  if (id && msgSheet) await deleteCommunityMessage(id, msgSheet.id);
                  setMsgSheet(null);
                }}
              >
                <Ionicons name="trash-outline" size={19} color={colors.rose} />
                <Text style={{ color: colors.rose, fontSize: 14.5, fontWeight: '700' }}>Delete Message</Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Modal>

      {/* Attachment Sheet */}
      <Modal visible={attachOpen} transparent animationType="fade" onRequestClose={() => setAttachOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setAttachOpen(false)}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
            <Text style={styles.sheetTitle}>Share to Community</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <Pressable style={styles.attItem} onPress={() => void pickPhoto(false)}>
                <View style={[styles.attIcon, { backgroundColor: colors.emeraldSoft }]}>
                  <Ionicons name="images" size={22} color={colors.emerald} />
                </View>
                <Text style={styles.attLbl}>Gallery</Text>
              </Pressable>
              <Pressable style={styles.attItem} onPress={() => void pickPhoto(true)}>
                <View style={[styles.attIcon, { backgroundColor: colors.cyanSoft }]}>
                  <Ionicons name="camera" size={22} color={colors.cyan} />
                </View>
                <Text style={styles.attLbl}>Camera</Text>
              </Pressable>
              <Pressable style={styles.attItem} onPress={() => void pickDoc()}>
                <View style={[styles.attIcon, { backgroundColor: colors.amberSoft }]}>
                  <Ionicons name="document-text" size={22} color={colors.amber} />
                </View>
                <Text style={styles.attLbl}>Document</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Members & Info Drawer */}
      <Modal visible={infoOpen} transparent animationType="slide" onRequestClose={() => setInfoOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setInfoOpen(false)}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 18, maxHeight: '72%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.sheetTitle}>{community?.name}</Text>
              <Pressable onPress={() => setInfoOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            {Boolean(community?.description) && (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{community?.description}</Text>
            )}
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '800', marginTop: 6 }}>
              MEMBERS ({community?.membersCount || membersList.length})
            </Text>
            {isCommAdmin && requestUsers.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.amber, fontSize: 12, fontWeight: '800' }}>
                  PENDING REQUESTS ({requestUsers.length})
                </Text>
                {requestUsers.map((u) => (
                  <View key={u.uid} style={styles.memberRow}>
                    <Avatar uri={u.avatar} name={u.fullName} size={32} />
                    <Text style={{ flex: 1, color: colors.white, fontSize: 13, fontWeight: '700' }}>{u.fullName}</Text>
                    <Pressable onPress={() => id && void acceptJoinRequest(id, u.uid)}>
                      <Ionicons name="checkmark-circle" size={24} color={colors.emerald} />
                    </Pressable>
                    <Pressable onPress={() => id && void declineJoinRequest(id, u.uid)}>
                      <Ionicons name="close-circle" size={24} color={colors.rose} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            <TextInput
              style={styles.input}
              placeholder="Search members..."
              placeholderTextColor={colors.textDim}
              value={memberQuery}
              onChangeText={setMemberQuery}
            />
            <FlatList
              data={membersList.filter((m) =>
                `${m.fullName} ${m.username}`.toLowerCase().includes(memberQuery.trim().toLowerCase())
              )}
              keyExtractor={(u) => u.uid}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.memberRow}
                  onPress={() => {
                    setInfoOpen(false);
                    router.push(`/user/${item.uid}`);
                  }}
                >
                  <Avatar uri={item.avatar} name={item.fullName} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.white, fontSize: 13.5, fontWeight: '700' }}>
                      {item.fullName}
                      {item.uid === creatorUid ? '  👑' : community?.admins?.includes(item.uid) ? '  🛡️' : ''}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>@{item.username}</Text>
                  </View>
                  {isCommAdmin && item.uid !== creatorUid && item.uid !== profile?.uid && (
                    <Pressable
                      onPress={() => {
                        Alert.alert('Remove Member?', `Remove ${item.fullName} from this community?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Remove',
                            style: 'destructive',
                            onPress: () => {
                              if (id) void removeMemberFromCommunity(id, item.uid);
                              setMembersList((p) => p.filter((x) => x.uid !== item.uid));
                            },
                          },
                        ]);
                      }}
                    >
                      <Ionicons name="person-remove-outline" size={18} color={colors.rose} />
                    </Pressable>
                  )}
                </Pressable>
              )}
            />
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
  sub: { color: colors.textMuted, fontSize: 11.5 },
  joinBtn: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.brand },
  leaveBtn: { backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  joinTxt: { color: colors.white, fontSize: 12, fontWeight: '800' },
  list: { padding: 14, gap: 8 },
  bubble: { maxWidth: '80%', borderRadius: 16, padding: 10, gap: 5 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.brand },
  other: { alignSelf: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  sender: { color: colors.brandBright, fontSize: 11, fontWeight: '800' },
  img: { width: 200, height: 150, borderRadius: 10 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 8, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.1)' },
  msg: { color: colors.white, fontSize: 14, lineHeight: 19 },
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
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.72)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, gap: 12, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  sheetTitle: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  attItem: { alignItems: 'center', gap: 6 },
  attIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  attLbl: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
});
