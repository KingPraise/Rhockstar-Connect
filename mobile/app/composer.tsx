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
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { createNativePost, createNotification } from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { colors } from '../src/theme/colors';

const DRAFT_KEY = 'rhockstar_mobile_post_draft';

export default function ComposerScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem(DRAFT_KEY).then((val) => {
      if (val) setContent(val);
    });
  }, []);

  useEffect(() => {
    if (content) {
      void AsyncStorage.setItem(DRAFT_KEY, content);
    } else {
      void AsyncStorage.removeItem(DRAFT_KEY);
    }
  }, [content]);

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
      setImages((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, 4));
    }
  };

  const handlePublish = async () => {
    if (!profile) return;
    if (!content.trim() && images.length === 0 && !pollQ.trim()) return;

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

    // Background publish when images are attached so users never wait on slow networks!
    if (draftImgs.length > 0) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await AsyncStorage.removeItem(DRAFT_KEY);
      router.back();
      void createNativePost({ profile, content: draftText, imageUris: draftImgs, poll }).then((res) => {
        if (res.success && res.postId) {
          void createNotification({
            userId: profile.uid,
            type: 'mention',
            title: 'Post Published',
            message: 'Your post and photos are now live on the feed.',
            targetId: res.postId,
            link: `/feed?postId=${res.postId}#post-${res.postId}`,
          });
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
          disabled={!content.trim() && images.length === 0 && !pollQ.trim()}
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
            placeholder="What's on your mind? Share a story, opportunity, or update..."
            placeholderTextColor={colors.textDim}
            value={content}
            onChangeText={setContent}
            multiline
            autoFocus
            textAlignVertical="top"
          />

          {images.length > 0 && (
            <View style={styles.imgGrid}>
              {images.map((uri, i) => (
                <View key={`${uri}-${i}`} style={styles.imgBox}>
                  <Image source={{ uri }} style={styles.img} contentFit="cover" />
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
          <Pressable style={styles.toolBtn} onPress={() => setShowPoll(!showPoll)}>
            <Ionicons name="bar-chart-outline" size={20} color={colors.amber} />
            <Text style={styles.toolText}>Poll</Text>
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
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
});
