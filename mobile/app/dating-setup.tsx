import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { router } from 'expo-router';
import { uploadMediaToCloudinary } from '../src/lib/api';
import { updateUserProfile } from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { formatDobIso } from '../src/lib/age';
import { DatePickerModal } from '../src/components/DatePickerModal';
import { GradientButton } from '../src/components/GradientButton';
import { promptPremiumLock } from '../src/components/PremiumLockModal';
import { VoiceNotePlayer } from '../src/components/VoiceNotePlayer';
import { colors, gradients } from '../src/theme/colors';

const GOALS = ['Long-term relationship', 'Casual dating', 'New friends', 'Networking'];
const VIBE_PROMPTS = [
  'Hot take on love',
  'My weekend vibe in 15 seconds',
  'Green flags I always look for',
  'Say hi & introduce your energy',
];
const CURATED_PROMPTS = [
  'A fun fact about me',
  'My ideal first date',
  'Two truths and a lie',
  'The quickest way to my heart is',
  'Together we could',
  'My love language is',
  'An unpopular opinion I hold',
  'I geek out on',
];

export default function DatingSetupScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [datingActive, setDatingActive] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [prompts, setPrompts] = useState([
    { prompt: CURATED_PROMPTS[0], answer: '' },
    { prompt: CURATED_PROMPTS[1], answer: '' },
    { prompt: CURATED_PROMPTS[3], answer: '' },
  ]);
  const [pickingPromptSlot, setPickingPromptSlot] = useState<number | null>(null);
  const [dob, setDob] = useState<Date>(new Date(2000, 0, 1));
  const [dobPicked, setDobPicked] = useState(false);
  const [dobModalOpen, setDobModalOpen] = useState(false);
  const [stateRes, setStateRes] = useState('');
  const [cityRes, setCityRes] = useState('');
  const [goal, setGoal] = useState(GOALS[0]);
  const [interests, setInterests] = useState('');
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [vibePrompt, setVibePrompt] = useState(VIBE_PROMPTS[0]);
  const [existingVoiceUrl, setExistingVoiceUrl] = useState<string | null>(null);
  const [recordedVoiceUri, setRecordedVoiceUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [saving, setSaving] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const isPaid =
    profile?.role === 'admin' ||
    profile?.subscriptionTier === 'pro' ||
    profile?.subscriptionTier === 'elite';

  useEffect(() => {
    if (!profile) return;
    setDatingActive(Boolean(profile.datingActive));
    setIncognito(Boolean(profile.datingIncognito));
    if (profile.datingPrompts && profile.datingPrompts.length > 0) {
      setPrompts([
        profile.datingPrompts[0] || { prompt: CURATED_PROMPTS[0], answer: '' },
        profile.datingPrompts[1] || { prompt: CURATED_PROMPTS[1], answer: '' },
        profile.datingPrompts[2] || { prompt: CURATED_PROMPTS[3], answer: '' },
      ]);
    }
    if (profile.dob) {
      const parsed = new Date(profile.dob);
      if (!Number.isNaN(parsed.getTime())) {
        setDob(parsed);
        setDobPicked(true);
      }
    }
    setGoal(profile.datingGoals || GOALS[0]);
    setInterests((profile.datingInterests || []).join(', '));
    setExistingPhotos(profile.datingPhotos || []);
    setExistingVoiceUrl(profile.datingIcebreaker?.audioUrl || profile.datingVoiceIntro || null);
    if (profile.datingIcebreaker?.prompt) setVibePrompt(profile.datingIcebreaker.prompt);
    if (typeof profile.location === 'object' && profile.location) {
      setStateRes(profile.location.state || '');
      setCityRes(profile.location.city || '');
    }
  }, [profile?.uid]);

  const toggleRecording = async () => {
    if (isRecording) {
      try {
        await recorder.stop();
        if (recorder.uri) setRecordedVoiceUri(recorder.uri);
      } finally {
        setIsRecording(false);
      }
      return;
    }

    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Microphone Needed', 'Please allow microphone access to record a 15s Vibe Check.');
      return;
    }
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
    } catch {
      Alert.alert('Recording Error', 'Could not start recording.');
    }
  };

  const pickAudioFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['audio/*'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setRecordedVoiceUri(res.assets[0].uri);
    }
  };

  const pickPhoto = async () => {
    if (existingPhotos.length + newPhotos.length >= 4) {
      Alert.alert('Max 4 Photos', 'You can upload up to 4 dating photos.');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setNewPhotos((p) => [...p, res.assets[0].uri]);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!stateRes.trim() || !cityRes.trim()) {
      Alert.alert('Location Required', 'State and City of residence are compulsory for Dating profiles.');
      return;
    }
    const totalPhotos = existingPhotos.length + newPhotos.length + (profile.avatar ? 1 : 0);
    if (datingActive && totalPhotos === 0) {
      Alert.alert('Photo Required', 'Please upload at least 1 dating photo before activating your dating profile.');
      return;
    }
    setSaving(true);
    try {
      const uploaded = await Promise.all(
        newPhotos.map((uri) => uploadMediaToCloudinary(uri, 'dating_photos', 'image'))
      );
      let finalVoiceUrl = existingVoiceUrl;
      if (recordedVoiceUri) {
        finalVoiceUrl = await uploadMediaToCloudinary(recordedVoiceUri, 'dating_voice', 'auto');
      }
      const datingPhotos = [...existingPhotos, ...uploaded];
      const datingPrompts = prompts
        .filter((p) => p.answer.trim())
        .map((p) => ({ prompt: p.prompt.trim(), answer: p.answer.trim() }));

      const updates = {
        datingActive,
        datingIncognito: isPaid ? incognito : false,
        datingPrompts,
        ...(dobPicked ? { dob: formatDobIso(dob) } : {}),
        datingGoals: goal,
        datingInterests: interests.split(',').map((s) => s.trim()).filter(Boolean),
        datingPhotos,
        ...(finalVoiceUrl
          ? {
              datingVoiceIntro: finalVoiceUrl,
              datingIcebreaker: {
                prompt: vibePrompt,
                audioUrl: finalVoiceUrl,
                duration: 15,
              },
            }
          : {}),
        location: {
          state: stateRes.trim(),
          city: cityRes.trim(),
          country: (typeof profile.location === 'object' && profile.location?.country) || 'Nigeria',
        },
      };
      const res = await updateUserProfile(profile.uid, updates, profile);
      if (res.success) {
        setProfile({ ...profile, ...updates });
        router.back();
      } else {
        Alert.alert('Error', res.error || 'Could not save dating profile.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="close" size={22} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Dating Setup</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Active in Dating</Text>
              <Text style={styles.sub}>Show my profile in 18+ discovery</Text>
            </View>
            <Switch
              value={datingActive}
              onValueChange={setDatingActive}
              trackColor={{ true: colors.rose, false: '#334155' }}
            />
          </View>
          <View style={[styles.switchRow, { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }]}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.label}>Double-Blind Incognito</Text>
                <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.amberSoft }}>
                  <Text style={{ color: colors.amber, fontSize: 9.5, fontWeight: '900' }}>PRO</Text>
                </View>
              </View>
              <Text style={styles.sub}>
                Hidden from general discovery — revealed only to people you like
              </Text>
            </View>
            <Switch
              value={incognito}
              onValueChange={(v) => {
                if (v && !isPaid) {
                  promptPremiumLock(
                    'Double-Blind Incognito Mode',
                    'Browse privately and reveal your dating profile only to people you like first with Rhockstar Pro or Elite.'
                  );
                  return;
                }
                setIncognito(v);
              }}
              trackColor={{ true: colors.brand, false: '#334155' }}
            />
          </View>
        </View>

        <Text style={styles.section}>Date of Birth (18+)</Text>
        <Pressable style={styles.card} onPress={() => setDobModalOpen(true)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="calendar-outline" size={20} color={colors.rose} />
              <Text style={{ color: dobPicked ? colors.white : colors.textDim, fontSize: 15, fontWeight: '700' }}>
                {dobPicked ? formatDobIso(dob) : 'Tap to pick day, month & year'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </View>
        </Pressable>

        <Text style={styles.section}>Location (Compulsory)</Text>
        <View style={styles.card}>
          <Text style={styles.fieldLabel}>State of Residence *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Lagos, Abuja FCT"
            placeholderTextColor={colors.textDim}
            value={stateRes}
            onChangeText={setStateRes}
          />
          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>City of Residence *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Ikeja, Lekki, Wuse II"
            placeholderTextColor={colors.textDim}
            value={cityRes}
            onChangeText={setCityRes}
          />
        </View>

        <Text style={styles.section}>Photos (Up to 4 — Tap × to Remove)</Text>
        <View style={styles.photosRow}>
          {existingPhotos.map((uri, i) => (
            <View key={`ex-${uri}-${i}`} style={{ position: 'relative' }}>
              <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              <Pressable
                style={styles.delPhotoBtn}
                onPress={() => setExistingPhotos((p) => p.filter((_, idx) => idx !== i))}
              >
                <Ionicons name="close" size={13} color={colors.white} />
              </Pressable>
            </View>
          ))}
          {newPhotos.map((uri, i) => (
            <View key={`nw-${uri}-${i}`} style={{ position: 'relative' }}>
              <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              <Pressable
                style={styles.delPhotoBtn}
                onPress={() => setNewPhotos((p) => p.filter((_, idx) => idx !== i))}
              >
                <Ionicons name="close" size={13} color={colors.white} />
              </Pressable>
            </View>
          ))}
          {existingPhotos.length + newPhotos.length < 4 && (
            <Pressable style={styles.addPhoto} onPress={() => void pickPhoto()}>
              <Ionicons name="add" size={26} color={colors.rose} />
            </Pressable>
          )}
        </View>

        <Text style={styles.section}>Relationship Goal</Text>
        <View style={styles.goalsRow}>
          {GOALS.map((g) => (
            <Pressable
              key={g}
              onPress={() => setGoal(g)}
              style={[styles.goalPill, goal === g && styles.goalActive]}
            >
              <Text style={[styles.goalText, goal === g && { color: colors.white }]}>{g}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Interests (comma separated)</Text>
        <TextInput
          style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
          placeholder="Music, Travel, Tech, Fitness..."
          placeholderTextColor={colors.textDim}
          value={interests}
          onChangeText={setInterests}
          multiline
        />

        <Text style={styles.section}>3 Dating Prompts (Tap Prompt to Change)</Text>
        <View style={[styles.card, { gap: 12 }]}>
          {prompts.map((item, idx) => (
            <View key={idx} style={{ gap: 5 }}>
              <Pressable
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                onPress={() => setPickingPromptSlot(idx)}
              >
                <Text style={[styles.fieldLabel, { color: colors.rose }]}>{item.prompt}</Text>
                <Ionicons name="swap-horizontal-outline" size={15} color={colors.rose} />
              </Pressable>
              <TextInput
                style={styles.input}
                placeholder="Write your answer..."
                placeholderTextColor={colors.textDim}
                value={item.answer}
                onChangeText={(v) =>
                  setPrompts((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, answer: v } : x))
                  )
                }
              />
            </View>
          ))}
        </View>

        <Text style={styles.section}>15s Voice Vibe Check</Text>
        <View style={styles.card}>
          <View style={[styles.goalsRow, { marginBottom: 10 }]}>
            {VIBE_PROMPTS.map((vp) => (
              <Pressable
                key={vp}
                onPress={() => setVibePrompt(vp)}
                style={[styles.goalPill, vibePrompt === vp && styles.goalActive]}
              >
                <Text style={[styles.goalText, vibePrompt === vp && { color: colors.white }]}>
                  {vp}
                </Text>
              </Pressable>
            ))}
          </View>
          {(recordedVoiceUri || existingVoiceUrl) && (
            <View style={{ marginBottom: 10 }}>
              <VoiceNotePlayer url={recordedVoiceUri || existingVoiceUrl!} prompt={vibePrompt} />
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              style={[
                styles.goalPill,
                {
                  flex: 1,
                  backgroundColor: isRecording ? colors.rose : colors.brandSoft,
                  borderColor: isRecording ? colors.rose : colors.borderBrand,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 11,
                },
              ]}
              onPress={() => void toggleRecording()}
            >
              <Ionicons name={isRecording ? 'stop-circle' : 'mic'} size={17} color={colors.white} />
              <Text style={{ color: colors.white, fontWeight: '800', fontSize: 12.5 }}>
                {isRecording ? 'Stop Recording' : 'Record 15s Mic'}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.goalPill,
                {
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 11,
                },
              ]}
              onPress={() => void pickAudioFile()}
            >
              <Ionicons name="musical-notes-outline" size={17} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontWeight: '800', fontSize: 12.5 }}>
                Upload Audio
              </Text>
            </Pressable>
          </View>
        </View>

        <GradientButton
          title="Save Dating Profile"
          onPress={() => void handleSave()}
          loading={saving}
          colors={gradients.dating}
          style={{ marginTop: 14 }}
        />
      </ScrollView>

      {/* Curated Prompt Picker Modal */}
      <Modal
        visible={pickingPromptSlot !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickingPromptSlot(null)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.82)', justifyContent: 'flex-end' }}
          onPress={() => setPickingPromptSlot(null)}
        >
          <Pressable
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 18,
              paddingBottom: insets.bottom + 20,
              gap: 8,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={{ color: colors.white, fontSize: 16.5, fontWeight: '900', marginBottom: 4 }}>
              Choose a Dating Prompt
            </Text>
            {CURATED_PROMPTS.map((cp) => (
              <Pressable
                key={cp}
                style={{ paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border }}
                onPress={() => {
                  if (pickingPromptSlot !== null) {
                    setPrompts((prev) =>
                      prev.map((x, i) => (i === pickingPromptSlot ? { ...x, prompt: cp } : x))
                    );
                  }
                  setPickingPromptSlot(null);
                }}
              >
                <Text style={{ color: colors.white, fontSize: 14.5, fontWeight: '700' }}>{cp}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <DatePickerModal
        visible={dobModalOpen}
        value={dob}
        maxYear={new Date().getFullYear() - 18}
        title="Date of Birth (18+)"
        onSelect={(d) => {
          setDob(d);
          setDobPicked(true);
        }}
        onClose={() => setDobModalOpen(false)}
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
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 16, gap: 10 },
  section: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 6,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: colors.white, fontSize: 15, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  fieldLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14.5,
  },
  photosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 78, height: 98, borderRadius: 14 },
  delPhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(2,6,23,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: 78,
    height: 98,
    borderRadius: 14,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  goalActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  goalText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
});
