import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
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
import { VoiceNotePlayer } from '../src/components/VoiceNotePlayer';
import { colors, gradients } from '../src/theme/colors';

const GOALS = ['Long-term relationship', 'Casual dating', 'New friends', 'Networking'];
const VIBE_PROMPTS = [
  'Hot take on love',
  'My weekend vibe in 15 seconds',
  'Green flags I always look for',
  'Say hi & introduce your energy',
];

export default function DatingSetupScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [datingActive, setDatingActive] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [promptQ1, setPromptQ1] = useState('A fun fact about me');
  const [promptA1, setPromptA1] = useState('');
  const [promptQ2, setPromptQ2] = useState('My ideal first date');
  const [promptA2, setPromptA2] = useState('');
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

  useEffect(() => {
    if (!profile) return;
    setDatingActive(Boolean(profile.datingActive));
    setIncognito(Boolean(profile.datingIncognito));
    if (profile.datingPrompts?.[0]) {
      setPromptQ1(profile.datingPrompts[0].prompt || 'A fun fact about me');
      setPromptA1(profile.datingPrompts[0].answer || '');
    }
    if (profile.datingPrompts?.[1]) {
      setPromptQ2(profile.datingPrompts[1].prompt || 'My ideal first date');
      setPromptA2(profile.datingPrompts[1].answer || '');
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
      const datingPrompts = [
        ...(promptA1.trim() ? [{ prompt: promptQ1.trim(), answer: promptA1.trim() }] : []),
        ...(promptA2.trim() ? [{ prompt: promptQ2.trim(), answer: promptA2.trim() }] : []),
      ];
      const updates = {
        datingActive,
        datingIncognito: incognito,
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
      const res = await updateUserProfile(profile.uid, updates);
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
              <Text style={styles.sub}>Show my profile in discovery</Text>
            </View>
            <Switch
              value={datingActive}
              onValueChange={setDatingActive}
              trackColor={{ true: colors.rose, false: '#334155' }}
            />
          </View>
          <View style={[styles.switchRow, { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Incognito Mode</Text>
              <Text style={styles.sub}>Hide from general discovery (only seen by people you like)</Text>
            </View>
            <Switch
              value={incognito}
              onValueChange={setIncognito}
              trackColor={{ true: colors.brand, false: '#334155' }}
            />
          </View>
        </View>

        <Text style={styles.section}>Date of Birth</Text>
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

        <Text style={styles.section}>Photos (Up to 4)</Text>
        <View style={styles.photosRow}>
          {[...existingPhotos, ...newPhotos].map((uri, i) => (
            <Image key={`${uri}-${i}`} source={{ uri }} style={styles.photo} contentFit="cover" />
          ))}
          {existingPhotos.length + newPhotos.length < 4 && (
            <Pressable style={styles.addPhoto} onPress={pickPhoto}>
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

        <Text style={styles.section}>Dating Prompts (Q&A)</Text>
        <View style={styles.card}>
          <Text style={styles.fieldLabel}>{promptQ1}</Text>
          <TextInput
            style={styles.input}
            placeholder="Share something memorable..."
            placeholderTextColor={colors.textDim}
            value={promptA1}
            onChangeText={setPromptA1}
          />
          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>{promptQ2}</Text>
          <TextInput
            style={styles.input}
            placeholder="Coffee walk, rooftop dinner, cinema..."
            placeholderTextColor={colors.textDim}
            value={promptA2}
            onChangeText={setPromptA2}
          />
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
          <Pressable
            style={[
              styles.goalPill,
              {
                backgroundColor: isRecording ? colors.rose : colors.brandSoft,
                borderColor: isRecording ? colors.rose : colors.borderBrand,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 11,
              },
            ]}
            onPress={() => void toggleRecording()}
          >
            <Ionicons name={isRecording ? 'stop' : 'mic'} size={16} color={colors.white} />
            <Text style={{ color: colors.white, fontSize: 13, fontWeight: '800' }}>
              {isRecording ? 'Stop Recording' : 'Record Voice Vibe Check'}
            </Text>
          </Pressable>
        </View>

        <GradientButton
          title="Save Dating Profile"
          onPress={handleSave}
          loading={saving}
          colors={gradients.dating}
          style={{ marginTop: 18 }}
        />
      </ScrollView>

      <DatePickerModal
        visible={dobModalOpen}
        value={dob}
        maxYear={new Date().getFullYear() - 18}
        title="Date of Birth"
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
  scroll: { padding: 14, gap: 10 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: colors.white, fontSize: 15, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 12.5, marginTop: 2 },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 10,
    marginLeft: 4,
  },
  fieldLabel: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14.5,
  },
  photosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 78, height: 96, borderRadius: 12 },
  addPhoto: {
    width: 78,
    height: 96,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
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
