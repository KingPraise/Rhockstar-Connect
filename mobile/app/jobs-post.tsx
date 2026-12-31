import { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  becomeEmployerAccount,
  createJobListing,
  type JobListing,
} from '../src/lib/services';
import { useAuthStore } from '../src/store/useAuthStore';
import { GradientButton } from '../src/components/GradientButton';
import { showToast } from '../src/components/ToastBanner';
import { colors } from '../src/theme/colors';

const JOB_TYPES: JobListing['type'][] = [
  'Full-time',
  'Part-time',
  'Contract',
  'Remote',
  'Internship',
];

export default function PostJobStandaloneScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState(profile?.fullName || '');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState<JobListing['type']>('Full-time');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [posting, setPosting] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const isEmployer = profile?.accountType === 'employer' || profile?.role === 'admin';

  const handleUpgrade = async () => {
    if (!profile || upgrading) return;
    setUpgrading(true);
    try {
      await becomeEmployerAccount(profile.uid);
      setProfile({ ...profile, accountType: 'employer', isProfessional: true });
      showToast('Account upgraded to Employer!', 'success');
    } finally {
      setUpgrading(false);
    }
  };

  const handlePost = async () => {
    if (!profile) return;
    if (!title.trim() || !location.trim() || !description.trim()) {
      Alert.alert('Missing Fields', 'Please enter Job Title, Location, and Description.');
      return;
    }
    setPosting(true);
    try {
      await createJobListing(
        {
          title: title.trim(),
          company: company.trim() || profile.fullName,
          department: department.trim() || undefined,
          location: location.trim(),
          type,
          salary: salary.trim() || 'Competitive',
          description: description.trim(),
          isFeatured,
        },
        profile.uid
      );
      showToast('Job vacancy published!', 'success');
      router.replace('/employer');
    } finally {
      setPosting(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="close" size={22} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Post a Job Vacancy</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 32 }}>
        {!isEmployer ? (
          <View style={styles.upgradeCard}>
            <Ionicons name="business" size={34} color={colors.cyan} />
            <Text style={styles.upTitle}>Employer Account Required</Text>
            <Text style={styles.upSub}>
              Upgrade your account for free to post verified job openings, build a Company Storefront, and manage candidates in the Cross-Job ATS Kanban.
            </Text>
            <GradientButton
              title="Upgrade to Employer Account"
              onPress={() => void handleUpgrade()}
              loading={upgrading}
              colors={['#0284c7', '#38bdf8']}
              style={{ width: '100%' }}
            />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Job Title *</Text>
            <TextInput style={styles.input} placeholder="e.g. Senior React Native Engineer" placeholderTextColor={colors.textDim} value={title} onChangeText={setTitle} />

            <Text style={styles.label}>Company Name</Text>
            <TextInput style={styles.input} placeholder="Your company name" placeholderTextColor={colors.textDim} value={company} onChangeText={setCompany} />

            <Text style={styles.label}>Department</Text>
            <TextInput style={styles.input} placeholder="e.g. Engineering, Product, Growth" placeholderTextColor={colors.textDim} value={department} onChangeText={setDepartment} />

            <Text style={styles.label}>Employment Type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {JOB_TYPES.map((jt) => {
                const active = type === jt;
                return (
                  <Pressable
                    key={jt}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setType(jt)}
                  >
                    <Text style={[styles.chipTxt, active && { color: colors.white }]}>{jt}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Location *</Text>
            <TextInput style={styles.input} placeholder="e.g. Lagos (Hybrid) or Remote" placeholderTextColor={colors.textDim} value={location} onChangeText={setLocation} />

            <Text style={styles.label}>Salary / Compensation Band</Text>
            <TextInput style={styles.input} placeholder="e.g. ₦600k – ₦900k / mo" placeholderTextColor={colors.textDim} value={salary} onChangeText={setSalary} />

            <Text style={styles.label}>Role Description & Requirements *</Text>
            <TextInput
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
              placeholder="Outline responsibilities, required skills, and perks..."
              placeholderTextColor={colors.textDim}
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.white, fontSize: 14, fontWeight: '700' }}>Featured Priority Role</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>Highlight with Featured badge for Pro/Elite talent</Text>
              </View>
              <Switch value={isFeatured} onValueChange={setIsFeatured} trackColor={{ true: colors.amber, false: '#334155' }} />
            </View>

            <GradientButton
              title="Publish Vacancy"
              onPress={() => void handlePost()}
              loading={posting}
              colors={['#0284c7', '#38bdf8']}
            />
          </View>
        )}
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
  upgradeCard: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.4)',
  },
  upTitle: { color: colors.white, fontSize: 19, fontWeight: '900' },
  upSub: { color: colors.textSecondary, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', marginTop: 2 },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: '#0284c7', borderColor: colors.cyan },
  chipTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
});
