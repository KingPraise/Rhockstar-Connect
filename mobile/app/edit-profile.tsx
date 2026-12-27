import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { uploadMediaToCloudinary } from '../src/lib/api';
import { updateUserProfile } from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { colors } from '../src/theme/colors';

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setHeadline(profile.headline || '');
    setBio(profile.bio || '');
    setSkills((profile.skills || []).join(', '));
  }, [profile?.uid]);

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setAvatarUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      let avatar = profile.avatar;
      if (avatarUri) {
        avatar = await uploadMediaToCloudinary(avatarUri, 'avatars', 'image');
      }
      const updates = {
        fullName: fullName.trim() || profile.fullName,
        headline: headline.trim(),
        bio: bio.trim(),
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        ...(avatar ? { avatar } : {}),
      };
      const res = await updateUserProfile(profile.uid, updates);
      if (res.success) {
        setProfile({ ...profile, ...updates });
        router.back();
      } else {
        Alert.alert('Error', res.error || 'Could not update profile.');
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
        <Text style={styles.title}>Edit Profile</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <Pressable style={styles.avatarWrap} onPress={pickAvatar}>
          <Avatar uri={avatarUri || profile?.avatar} name={fullName || 'U'} size={92} borderColor={colors.brand} />
          <Text style={styles.changePhoto}>Change Profile Photo</Text>
        </Pressable>

        <Text style={styles.label}>Full Name</Text>
        <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholderTextColor={colors.textDim} />

        <Text style={styles.label}>Headline</Text>
        <TextInput style={styles.input} placeholder="Product Designer • Engineer" value={headline} onChangeText={setHeadline} placeholderTextColor={colors.textDim} />

        <Text style={styles.label}>Bio</Text>
        <TextInput style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]} placeholder="Tell people about yourself..." value={bio} onChangeText={setBio} multiline placeholderTextColor={colors.textDim} />

        <Text style={styles.label}>Skills (comma separated)</Text>
        <TextInput style={styles.input} placeholder="React Native, Marketing, Sales..." value={skills} onChangeText={setSkills} placeholderTextColor={colors.textDim} />

        <GradientButton title="Save Changes" onPress={handleSave} loading={saving} style={{ marginTop: 18 }} />
      </ScrollView>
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
  scroll: { padding: 18, gap: 10 },
  avatarWrap: { alignItems: 'center', marginBottom: 12, gap: 8 },
  changePhoto: { color: colors.brandBright, fontSize: 13.5, fontWeight: '700' },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginTop: 6 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    color: colors.white,
    fontSize: 15,
  },
});
