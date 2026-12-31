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
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { uploadMediaToCloudinary } from '../src/lib/api';
import { updateUserProfile } from '../src/lib/services';
import { formatDobIso } from '../src/lib/age';
import { PROFILE_THEMES } from '../src/lib/profileProgress';
import { useAuthStore, type UserExperienceItem } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { DatePickerModal } from '../src/components/DatePickerModal';
import { GradientButton } from '../src/components/GradientButton';
import { colors } from '../src/theme/colors';

type EditTab = 'personal' | 'professional' | 'social' | 'privacy';

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [tab, setTab] = useState<EditTab>('personal');

  // Personal
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [stateLoc, setStateLoc] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [dob, setDob] = useState<Date>(new Date(2000, 0, 1));
  const [dobPicked, setDobPicked] = useState(false);
  const [dobOpen, setDobOpen] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [profileTheme, setProfileTheme] = useState<string>('default');

  // Professional Mode & Company Metadata
  const [isProfessional, setIsProfessional] = useState(false);
  const [professionalCategory, setProfessionalCategory] = useState('');
  const [industry, setIndustry] = useState('');
  const [companySize, setCompanySize] = useState('');
  const [foundedYear, setFoundedYear] = useState('');
  const [experience, setExperience] = useState<UserExperienceItem[]>([]);
  const [website, setWebsite] = useState('');
  const [skills, setSkills] = useState('');
  const [education, setEducation] = useState('');
  const [certifications, setCertifications] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [resumeFile, setResumeFile] = useState<{ uri: string; name: string; mime?: string } | null>(null);

  // Social
  const [linkedin, setLinkedin] = useState('');
  const [twitter, setTwitter] = useState('');
  const [github, setGithub] = useState('');
  const [instagram, setInstagram] = useState('');

  // Privacy
  const [visibility, setVisibility] = useState<'public' | 'connections' | 'private'>('public');

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setUsername(profile.username || '');
    setPhone(profile.phone || '');
    setRelationship(profile.relationship || '');
    setHeadline(profile.headline || '');
    setBio(profile.bio || '');
    if (typeof profile.location === 'object' && profile.location) {
      setCity(profile.location.city || '');
      setStateLoc(profile.location.state || '');
      setCountry(profile.location.country || 'Nigeria');
    } else if (typeof profile.location === 'string') {
      const [c, s, cnt] = profile.location.split(',');
      setCity(c?.trim() || '');
      setStateLoc(s?.trim() || '');
      if (cnt?.trim()) setCountry(cnt.trim());
    }
    if (profile.dob) {
      const parsed = new Date(profile.dob);
      if (!Number.isNaN(parsed.getTime())) {
        setDob(parsed);
        setDobPicked(true);
      }
    }
    setIsProfessional(Boolean(profile.isProfessional || profile.accountType === 'employer' || profile.headline || (profile.skills?.length || 0) > 0));
    setProfessionalCategory(profile.professionalCategory || '');
    setIndustry(profile.industry || '');
    setCompanySize(profile.companySize || '');
    setFoundedYear(profile.foundedYear || '');
    setExperience(profile.experience || []);
    setWebsite(profile.website || '');
    setSkills((profile.skills || []).join(', '));
    setEducation(profile.education || '');
    setCertifications((profile.certifications || []).join(', '));
    setPortfolio((profile.portfolio || []).join(', '));
    setLinkedin(profile.socialLinks?.linkedin || '');
    setTwitter(profile.socialLinks?.twitter || '');
    setGithub(profile.socialLinks?.github || '');
    setInstagram(profile.socialLinks?.instagram || '');
    setVisibility(profile.visibility || 'public');
    setProfileTheme(profile.profileTheme || 'default');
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

  const pickResume = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      setResumeFile({
        uri: res.assets[0].uri,
        name: res.assets[0].name || 'resume.pdf',
        mime: res.assets[0].mimeType || 'application/pdf',
      });
    }
  };

  const pickCover = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 7],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setCoverUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      let avatar = profile.avatar;
      let coverImage = profile.coverImage;
      let resumeUrl = profile.resumeUrl;
      if (avatarUri) {
        avatar = await uploadMediaToCloudinary(avatarUri, 'avatars', 'image');
      }
      if (coverUri) {
        coverImage = await uploadMediaToCloudinary(coverUri, 'covers', 'image');
      }
      if (resumeFile) {
        resumeUrl = await uploadMediaToCloudinary(
          resumeFile.uri,
          'resumes',
          'auto',
          undefined,
          resumeFile.name,
          resumeFile.mime
        );
      }

      const cleanHandle = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      const usernameChanged = cleanHandle && cleanHandle !== (profile.username || '').toLowerCase();

      const updates: Partial<typeof profile> = {
        fullName: fullName.trim() || profile.fullName,
        ...(usernameChanged ? { username: cleanHandle } : {}),
        phone: phone.trim(),
        relationship: relationship.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        location: {
          city: city.trim(),
          state: stateLoc.trim(),
          country: country.trim() || 'Nigeria',
        },
        ...(dobPicked ? { dob: formatDobIso(dob) } : {}),
        isProfessional,
        professionalCategory: professionalCategory.trim(),
        industry: industry.trim(),
        companySize: companySize.trim(),
        foundedYear: foundedYear.trim(),
        experience: experience.filter((e) => e.role.trim() || e.company.trim()),
        website: website.trim(),
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        education: education.trim(),
        certifications: certifications.split(',').map((s) => s.trim()).filter(Boolean),
        portfolio: portfolio.split(',').map((s) => s.trim()).filter(Boolean),
        socialLinks: {
          linkedin: linkedin.trim(),
          twitter: twitter.trim(),
          github: github.trim(),
          instagram: instagram.trim(),
        },
        visibility,
        profileTheme,
        ...(avatar ? { avatar } : {}),
        ...(coverImage ? { coverImage } : {}),
        ...(resumeUrl ? { resumeUrl } : {}),
      };

      const res = await updateUserProfile(profile.uid, updates, profile);
      if (res.success) {
        setProfile({ ...profile, ...updates });
        Alert.alert('Saved!', 'Your profile has been updated.');
        router.back();
      } else {
        Alert.alert('Error', res.error || 'Could not update profile.');
      }
    } catch (err) {
      Alert.alert('Upload Failed', (err as Error).message || 'Please try again.');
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

      <View style={styles.tabRow}>
        {(['personal', 'professional', 'social', 'privacy'] as const).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabTxt, active && { color: colors.white }]}>
                {t === 'professional' ? 'Pro Mode' : t.charAt(0).toUpperCase() + t.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        {tab === 'personal' && (
          <>
            <Pressable style={styles.avatarWrap} onPress={() => void pickAvatar()}>
              <Avatar uri={avatarUri || profile?.avatar} name={fullName || 'Member'} size={86} borderColor={colors.brand} />
              <Text style={styles.changePhoto}>Change Profile Photo</Text>
            </Pressable>

            <Pressable style={styles.cvBtn} onPress={() => void pickCover()}>
              <Ionicons name="image-outline" size={18} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontWeight: '700', fontSize: 13 }}>
                {coverUri ? 'New Cover Selected ✓' : profile?.coverImage ? 'Change Cover Photo' : 'Upload Cover Photo'}
              </Text>
            </Pressable>

            <Text style={styles.label}>Profile Theme</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Object.entries(PROFILE_THEMES).map(([key, th]) => {
                const active = profileTheme === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setProfileTheme(key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: active ? `${th.accent}33` : colors.card,
                      borderWidth: 1,
                      borderColor: active ? th.accent : colors.border,
                    }}
                  >
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: th.accent }} />
                    <Text style={{ color: active ? colors.white : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                      {th.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Full Name</Text>
            <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Username (@handle)</Text>
            <TextInput
              style={styles.input}
              value={username}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              onChangeText={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              placeholder="yourhandle"
              placeholderTextColor={colors.textDim}
            />

            <Text style={styles.label}>Phone Number (Optional)</Text>
            <TextInput
              style={styles.input}
              value={phone}
              keyboardType="phone-pad"
              onChangeText={setPhone}
              placeholder="+234 800 000 0000"
              placeholderTextColor={colors.textDim}
            />

            <Text style={styles.label}>Relationship Status</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {['Single', 'Open to Dating', 'In a Relationship', 'Married', 'Prefer not to say'].map((st) => {
                const active = relationship === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => setRelationship(active ? '' : st)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: active ? colors.brand : colors.card,
                      borderWidth: 1,
                      borderColor: active ? colors.brandBright : colors.border,
                    }}
                  >
                    <Text style={{ color: active ? colors.white : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                      {st}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, { minHeight: 88, textAlignVertical: 'top' }]}
              placeholder="Tell people about yourself..."
              value={bio}
              onChangeText={setBio}
              multiline
              placeholderTextColor={colors.textDim}
            />

            <Text style={styles.label}>City</Text>
            <TextInput style={styles.input} placeholder="e.g. Lagos" value={city} onChangeText={setCity} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>State</Text>
            <TextInput style={styles.input} placeholder="e.g. Lagos State" value={stateLoc} onChangeText={setStateLoc} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Country</Text>
            <TextInput style={styles.input} placeholder="e.g. Nigeria" value={country} onChangeText={setCountry} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Date of Birth</Text>
            <Pressable style={styles.input} onPress={() => setDobOpen(true)}>
              <Text style={{ color: dobPicked ? colors.white : colors.textDim, fontSize: 15 }}>
                {dobPicked ? formatDobIso(dob) : 'Tap to pick day, month & year'}
              </Text>
            </Pressable>
          </>
        )}

        {tab === 'professional' && (
          <>
            <View style={styles.proCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.proTitle}>Professional Mode</Text>
                <Text style={styles.proSub}>
                  Showcase your headline, skills, education, certifications, portfolio & CV on your profile.
                </Text>
              </View>
              <Switch
                value={isProfessional}
                onValueChange={setIsProfessional}
                trackColor={{ true: colors.cyan, false: '#334155' }}
              />
            </View>

            <Text style={styles.label}>Category / Industry</Text>
            <TextInput style={styles.input} placeholder="e.g. Software, Design, Music, Finance..." value={professionalCategory} onChangeText={setProfessionalCategory} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Professional Headline</Text>
            <TextInput style={styles.input} placeholder="Product Designer • Engineer" value={headline} onChangeText={setHeadline} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Skills (comma separated)</Text>
            <TextInput style={styles.input} placeholder="React Native, Marketing, Sales..." value={skills} onChangeText={setSkills} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Education</Text>
            <TextInput style={styles.input} placeholder="B.Sc Computer Science..." value={education} onChangeText={setEducation} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Certifications (comma separated)</Text>
            <TextInput style={styles.input} placeholder="AWS, Google UX, PMP..." value={certifications} onChangeText={setCertifications} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Portfolio Links (comma separated)</Text>
            <TextInput style={styles.input} placeholder="https://behance.net/..., https://..." autoCapitalize="none" value={portfolio} onChangeText={setPortfolio} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Website</Text>
            <TextInput style={styles.input} placeholder="https://yoursite.com" autoCapitalize="none" value={website} onChangeText={setWebsite} placeholderTextColor={colors.textDim} />

            {profile?.accountType === 'employer' && (
              <>
                <Text style={styles.label}>Company Industry</Text>
                <TextInput style={styles.input} placeholder="e.g. Fintech, E-commerce, Healthcare" value={industry} onChangeText={setIndustry} placeholderTextColor={colors.textDim} />

                <Text style={styles.label}>Company Size</Text>
                <TextInput style={styles.input} placeholder="e.g. 11–50 employees" value={companySize} onChangeText={setCompanySize} placeholderTextColor={colors.textDim} />

                <Text style={styles.label}>Founded Year</Text>
                <TextInput style={styles.input} placeholder="e.g. 2021" keyboardType="number-pad" value={foundedYear} onChangeText={setFoundedYear} placeholderTextColor={colors.textDim} />
              </>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              <Text style={styles.label}>Work Experience</Text>
              <Pressable
                onPress={() =>
                  setExperience((prev) => [
                    ...prev,
                    { id: `${Date.now()}`, role: '', company: '', period: '', description: '' },
                  ])
                }
              >
                <Text style={{ color: colors.cyan, fontSize: 12.5, fontWeight: '800' }}>+ Add Role</Text>
              </Pressable>
            </View>
            {experience.map((exp, idx) => (
              <View
                key={exp.id || idx}
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 14,
                  padding: 12,
                  gap: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '800' }}>Role #{idx + 1}</Text>
                  <Pressable onPress={() => setExperience((p) => p.filter((_, i) => i !== idx))}>
                    <Ionicons name="trash-outline" size={16} color={colors.rose} />
                  </Pressable>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Job Title (e.g. Senior Frontend Engineer)"
                  placeholderTextColor={colors.textDim}
                  value={exp.role}
                  onChangeText={(v) =>
                    setExperience((p) => p.map((x, i) => (i === idx ? { ...x, role: v } : x)))
                  }
                />
                <TextInput
                  style={styles.input}
                  placeholder="Company Name"
                  placeholderTextColor={colors.textDim}
                  value={exp.company}
                  onChangeText={(v) =>
                    setExperience((p) => p.map((x, i) => (i === idx ? { ...x, company: v } : x)))
                  }
                />
                <TextInput
                  style={styles.input}
                  placeholder="Period (e.g. 2023 – Present)"
                  placeholderTextColor={colors.textDim}
                  value={exp.period}
                  onChangeText={(v) =>
                    setExperience((p) => p.map((x, i) => (i === idx ? { ...x, period: v } : x)))
                  }
                />
                <TextInput
                  style={styles.input}
                  placeholder="Short summary (optional)"
                  placeholderTextColor={colors.textDim}
                  value={exp.description || ''}
                  onChangeText={(v) =>
                    setExperience((p) => p.map((x, i) => (i === idx ? { ...x, description: v } : x)))
                  }
                />
              </View>
            ))}

            <Text style={styles.label}>Resume / CV (PDF / DOCX)</Text>
            <Pressable style={styles.cvBtn} onPress={() => void pickResume()}>
              <Ionicons name="document-attach-outline" size={18} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontWeight: '700', fontSize: 13.5 }}>
                {resumeFile ? resumeFile.name : profile?.resumeUrl ? 'Update Uploaded Resume' : 'Upload Resume PDF'}
              </Text>
            </Pressable>
          </>
        )}

        {tab === 'social' && (
          <>
            <Text style={styles.label}>LinkedIn</Text>
            <TextInput style={styles.input} placeholder="https://linkedin.com/in/..." autoCapitalize="none" value={linkedin} onChangeText={setLinkedin} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>X / Twitter</Text>
            <TextInput style={styles.input} placeholder="https://x.com/..." autoCapitalize="none" value={twitter} onChangeText={setTwitter} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>GitHub</Text>
            <TextInput style={styles.input} placeholder="https://github.com/..." autoCapitalize="none" value={github} onChangeText={setGithub} placeholderTextColor={colors.textDim} />

            <Text style={styles.label}>Instagram</Text>
            <TextInput style={styles.input} placeholder="https://instagram.com/..." autoCapitalize="none" value={instagram} onChangeText={setInstagram} placeholderTextColor={colors.textDim} />
          </>
        )}

        {tab === 'privacy' && (
          <View style={{ gap: 10 }}>
            <Text style={styles.label}>Profile Visibility</Text>
            {(['public', 'connections', 'private'] as const).map((v) => {
              const active = visibility === v;
              return (
                <Pressable
                  key={v}
                  style={[styles.visCard, active && styles.visActive]}
                  onPress={() => setVisibility(v)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.visTitle}>{v.charAt(0).toUpperCase() + v.slice(1)}</Text>
                    <Text style={styles.visSub}>
                      {v === 'public'
                        ? 'Anyone on Rhockstar Connect can view your profile'
                        : v === 'connections'
                          ? 'Only accepted connections can view full details'
                          : 'Keep your profile hidden from general discovery'}
                    </Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={active ? colors.brandBright : colors.textDim}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        <GradientButton title="Save Changes" onPress={handleSave} loading={saving} style={{ marginTop: 18 }} />
      </ScrollView>

      <DatePickerModal
        visible={dobOpen}
        value={dob}
        maxYear={new Date().getFullYear() - 18}
        title="Date of Birth (18+)"
        onSelect={(d) => {
          setDob(d);
          setDobPicked(true);
        }}
        onClose={() => setDobOpen(false)}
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
  tabRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.input,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: colors.brand },
  tabTxt: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800' },
  scroll: { padding: 16, gap: 9 },
  avatarWrap: { alignItems: 'center', marginBottom: 8, gap: 8 },
  changePhoto: { color: colors.brandBright, fontSize: 13, fontWeight: '700' },
  label: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', marginTop: 5 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    color: colors.white,
    fontSize: 14.5,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.cyanSoft,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
    marginBottom: 4,
  },
  proTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  proSub: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 2 },
  cvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 13,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
  },
  visCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  visActive: { borderColor: colors.brandBright, backgroundColor: colors.brandSoft },
  visTitle: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  visSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
});
