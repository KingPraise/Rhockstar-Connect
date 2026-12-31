import { useEffect, useState } from 'react';
import {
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
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { createNativePost, createNotification, fetchAllUsers } from '../src/lib/services';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { VideoPostPlayer } from '../src/components/VideoPostPlayer';
import { PhotoEditorModal } from '../src/components/PhotoEditorModal';
import { showToast } from '../src/components/ToastBanner';
import { colors } from '../src/theme/colors';

const DRAFT_KEY = 'rhockstar_mobile_post_draft';
const MAX_POST_CHARS = 60000;

export default function ComposerScreen() {
  const insets = useSafeAreaInsets();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { profile } = useAuthStore();
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [editingImgIdx, setEditingImgIdx] = useState<number | null>(null);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [docFile, setDocFile] = useState<{ uri: string; name: string; mime?: string } | null>(null);
  const [showPoll, setShowPoll] = useState(mode === 'poll');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [posting, setPosting] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(DRAFT_KEY).then((val) => {
      if (val) setContent(val);
    });
    if (mode === 'photo') {
      setTimeout(() => void pickImages(), 250);
    }
  }, []);

  useEffect(() => {
    if (content) {
      void AsyncStorage.setItem(DRAFT_KEY, content);
    } else {
      void AsyncStorage.removeItem(DRAFT_KEY);
    }
  }, [content]);

  const handleTextChange = (val: string) => {
    const bounded = val.length > MAX_POST_CHARS ? val.slice(0, MAX_POST_CHARS) : val;
    setContent(bounded);
    const match = bounded.match(/(^|\s)@([a-zA-Z0-9_]*)$/);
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
    const updated = content.replace(/@([a-zA-Z0-9_]*)$/, `@${user.username} `);
    setContent(updated);
    setMentionQuery(null);
  };

  const mentionResults =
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

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow gallery access to select videos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: 300, // Up to 5 minutes!
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const asset = result.assets[0];
      const durSec = asset.duration
        ? asset.duration > 1000
          ? asset.duration / 1000
          : asset.duration
        : 0;
      if (durSec > 305) {
        Alert.alert('Video Too Long', 'Please select a video up to 5 minutes long.');
        return;
      }
      setImages([]);
      setVideoUri(asset.uri);
    }
  };

  const pickImages = async () => {
    const remaining = 4 - images.length;
    if (remaining <= 0) {
      Alert.alert('Limit Reached', 'You can attach up to 4 photos per post.');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow gallery access to select photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      setVideoUri(null);
      setImages((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, 4));
    }
  };

  const pickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const f = res.assets[0];
        if (f.size && f.size > 15 * 1024 * 1024) {
          Alert.alert('File Too Large', 'Max document size is 15 MB.');
          return;
        }
        setDocFile({ uri: f.uri, name: f.name || 'Attachment', mime: f.mimeType || undefined });
      }
    } catch {
      Alert.alert('Error', 'Could not select document.');
    }
  };

  const handlePublish = async () => {
    if (!profile) return;
    if (!content.trim() && images.length === 0 && !videoUri && !docFile && !pollQ.trim()) return;

    let poll = null;
    if (showPoll && pollQ.trim()) {
      const valid = pollOpts.map((o) => o.trim()).filter(Boolean);
      if (valid.length < 2) {
        Alert.alert('Poll Error', 'Please add at least 2 poll options.');
        return;
      }
      poll = {
        question: pollQ.trim(),
        options: valid.map((text, idx) => ({ id: `opt_${idx}_${Date.now()}`, text, votes: [] })),
        totalVotes: 0,
      };
    }

    const draftText = content;
    const draftImgs = [...images];
    const draftVideo = videoUri;
    const draftDoc = docFile;

    // Background publish when media or docs are attached — keep DRAFT_KEY until upload succeeds!
    if (draftImgs.length > 0 || draftVideo || draftDoc) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      showToast('Uploading post in background...', 'info');
      router.back();
      void createNativePost({
        profile,
        content: draftText,
        imageUris: draftImgs.length > 0 ? draftImgs : undefined,
        videoUri: draftVideo,
        documentUri: draftDoc?.uri,
        documentName: draftDoc?.name,
        documentMime: draftDoc?.mime,
        poll,
      }).then((res) => {
        if (res.success && res.postId) {
          void AsyncStorage.removeItem(DRAFT_KEY);
          showToast('Post published!', 'success');
          void createNotification({
            userId: profile.uid,
            type: 'mention',
            title: 'Post Published',
            message: draftVideo
              ? 'Your video post finished uploading and is now live!'
              : draftDoc
                ? 'Your post and attachment are now live on the feed.'
                : 'Your post and photos are now live on the feed.',
            targetId: res.postId,
            link: `/feed?postId=${res.postId}#post-${res.postId}`,
          });
        } else if (!res.success) {
          // Restore draft text automatically so user never loses their post!
          if (draftText) void AsyncStorage.setItem(DRAFT_KEY, draftText);
          Alert.alert(
            'Upload Failed (Draft Saved)',
            res.error || 'Could not upload media. Your text draft has been preserved in the composer.'
          );
        }
      });
      return;
    }

    setPosting(true);
    const res = await createNativePost({ profile, content: draftText, poll });
    setPosting(false);
    if (res.success) {
      await AsyncStorage.removeItem(DRAFT_KEY);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } else {
      Alert.alert('Error', res.error || 'Failed to publish post.');
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={22} color={colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>New Post</Text>
        <GradientButton
          title="Post"
          onPress={handlePublish}
          loading={posting}
          disabled={!content.trim() && images.length === 0 && !videoUri && !docFile && !pollQ.trim()}
          style={{ borderRadius: 12, paddingHorizontal: 0 }}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.authorRow}>
            <Avatar uri={profile?.avatar} name={profile?.fullName || 'You'} size={42} />
            <View>
              <Text style={styles.name}>{profile?.fullName}</Text>
              <Text style={styles.handle}>@{profile?.username}</Text>
            </View>
          </View>

          <TextInput
            style={styles.textarea}
            placeholder="What's on your mind? Type @ to mention someone..."
            placeholderTextColor={colors.textDim}
            value={content}
            onChangeText={handleTextChange}
            multiline
            autoFocus
            maxLength={MAX_POST_CHARS}
            textAlignVertical="top"
          />
          <Text
            style={{
              alignSelf: 'flex-end',
              fontSize: 11.5,
              fontWeight: '700',
              color: content.length > MAX_POST_CHARS * 0.9 ? colors.rose : colors.textDim,
              marginTop: -8,
            }}
          >
            {content.length.toLocaleString()} / {MAX_POST_CHARS.toLocaleString()}
          </Text>

          {/* @Mention Autocomplete */}
          {mentionResults.length > 0 && (
            <View style={styles.mentionBox}>
              {mentionResults.map((u) => (
                <Pressable
                  key={u.uid}
                  style={styles.mentionRow}
                  onPress={() => insertMention(u)}
                >
                  <Avatar uri={u.avatar} name={u.fullName} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.white, fontSize: 13.5, fontWeight: '700' }}>
                      {u.fullName}
                    </Text>
                    <Text style={{ color: colors.cyan, fontSize: 12 }}>@{u.username}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {/* Video Preview */}
          {videoUri && (
            <View style={styles.videoBox}>
              <VideoPostPlayer url={videoUri} />
              <Pressable style={styles.removeImg} onPress={() => setVideoUri(null)}>
                <Ionicons name="close" size={14} color={colors.white} />
              </Pressable>
            </View>
          )}

          {images.length > 0 && (
            <View style={styles.imgGrid}>
              {images.map((uri, i) => (
                <View key={`${uri}-${i}`} style={styles.imgBox}>
                  <Pressable style={{ flex: 1 }} onPress={() => setEditingImgIdx(i)}>
                    <Image source={{ uri }} style={styles.img} contentFit="cover" />
                  </Pressable>
                  <Pressable
                    style={[styles.removeImg, { left: 6, right: undefined, backgroundColor: 'rgba(139,92,246,0.88)' }]}
                    onPress={() => setEditingImgIdx(i)}
                  >
                    <Ionicons name="pencil" size={12} color={colors.white} />
                  </Pressable>
                  <Pressable
                    style={styles.removeImg}
                    onPress={() => setImages((p) => p.filter((_, idx) => idx !== i))}
                  >
                    <Ionicons name="close" size={14} color={colors.white} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {docFile && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
              <Ionicons name="document-text" size={20} color={colors.cyan} />
              <Text style={{ flex: 1, color: colors.white, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                {docFile.name}
              </Text>
              <Pressable onPress={() => setDocFile(null)}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          )}

          {showPoll && (
            <View style={styles.pollCard}>
              <Text style={styles.pollLabel}>Create Poll</Text>
              <TextInput
                style={styles.pollInput}
                placeholder="Ask a question..."
                placeholderTextColor={colors.textDim}
                value={pollQ}
                onChangeText={setPollQ}
              />
              {pollOpts.map((opt, idx) => (
                <TextInput
                  key={idx}
                  style={styles.pollInput}
                  placeholder={`Option ${idx + 1}`}
                  placeholderTextColor={colors.textDim}
                  value={opt}
                  onChangeText={(val) =>
                    setPollOpts((prev) => prev.map((o, i) => (i === idx ? val : o)))
                  }
                />
              ))}
              {pollOpts.length < 4 && (
                <Pressable onPress={() => setPollOpts((p) => [...p, ''])}>
                  <Text style={{ color: colors.brandBright, fontWeight: '700', fontSize: 13 }}>
                    + Add Option
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>

        <View style={[styles.toolbar, { paddingBottom: insets.bottom + 10 }]}>
          <Pressable style={styles.toolBtn} onPress={pickImages}>
            <Ionicons name="images-outline" size={20} color={colors.emerald} />
            <Text style={styles.toolText}>Photos ({images.length}/4)</Text>
          </Pressable>
          <Pressable style={styles.toolBtn} onPress={pickVideo}>
            <Ionicons name="videocam-outline" size={20} color={colors.brandBright} />
            <Text style={styles.toolText}>{videoUri ? 'Video ✓' : 'Video'}</Text>
          </Pressable>
          <Pressable style={styles.toolBtn} onPress={pickDocument}>
            <Ionicons name="document-attach-outline" size={20} color={colors.cyan} />
            <Text style={styles.toolText}>{docFile ? 'Doc ✓' : 'Doc'}</Text>
          </Pressable>
          <Pressable style={styles.toolBtn} onPress={() => setShowPoll(!showPoll)}>
            <Ionicons name="bar-chart-outline" size={20} color={colors.amber} />
            <Text style={styles.toolText}>Poll</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <PhotoEditorModal
        visible={editingImgIdx !== null}
        uri={editingImgIdx !== null ? images[editingImgIdx] : null}
        onSave={(editedUri, captionOverlay) => {
          if (editingImgIdx === null) return;
          setImages((prev) => prev.map((u, idx) => (idx === editingImgIdx ? editedUri : u)));
          if (captionOverlay && !content.includes(captionOverlay)) {
            setContent((prev) => (prev ? `${prev}\n${captionOverlay}` : captionOverlay));
          }
        }}
        onClose={() => setEditingImgIdx(null)}
      />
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
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeBtn: { padding: 6 },
  headerTitle: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  body: { padding: 16, gap: 14 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.white, fontSize: 15, fontWeight: '700' },
  handle: { color: colors.textMuted, fontSize: 12 },
  textarea: {
    color: colors.white,
    fontSize: 16,
    lineHeight: 24,
    minHeight: 160,
  },
  imgGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  imgBox: { width: '48%', height: 150, borderRadius: 14, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  removeImg: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  pollLabel: { color: colors.brandBright, fontSize: 13, fontWeight: '800' },
  pollInput: {
    backgroundColor: colors.input,
    borderRadius: 10,
    padding: 11,
    color: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  mentionBox: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    overflow: 'hidden',
  },
  mentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  videoBox: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
});
