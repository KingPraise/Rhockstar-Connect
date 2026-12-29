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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  createJobListing,
  deleteJobListing,
  fetchJobs,
  updateJobStatus,
  type JobListing,
} from '../../src/lib/services';
import { useAuthStore } from '../../src/store/useAuthStore';
import { GradientButton } from '../../src/components/GradientButton';
import { colors } from '../../src/theme/colors';

export default function EmployerScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [posting, setPosting] = useState(false);

  const load = async () => {
    if (!profile?.uid) return;
    const all = await fetchJobs();
    setJobs(all.filter((j) => j.companyId === profile.uid));
  };

  useEffect(() => {
    void load();
  }, [profile?.uid]);

  const handlePost = async () => {
    if (!profile || !title.trim() || !location.trim() || !description.trim()) {
      Alert.alert('Missing Fields', 'Please enter Job Title, Location, and Description.');
      return;
    }
    setPosting(true);
    try {
      await createJobListing(
        {
          title: title.trim(),
          company: company.trim() || profile.fullName,
          location: location.trim(),
          type: 'Full-time',
          salary: salary.trim() || 'Competitive',
          description: description.trim(),
        },
        profile.uid
      );
      setTitle('');
      setCompany('');
      setLocation('');
      setSalary('');
      setDescription('');
      await load();
      Alert.alert('Posted!', 'Your vacancy is now live.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Employer Job Manager</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <Pressable
          style={styles.adsBanner}
          onPress={() => router.push('/employer-ads')}
        >
          <View style={styles.adsIcon}>
            <Ionicons name="megaphone" size={20} color={colors.brandBright} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.adsTitle}>Sponsored Ads Manager</Text>
            <Text style={styles.adsSub}>Promote your brand & track impressions</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
        </Pressable>

        <Text style={styles.section}>Post New Vacancy</Text>
        <View style={styles.card}>
          <TextInput style={styles.input} placeholder="Job Title *" placeholderTextColor={colors.textDim} value={title} onChangeText={setTitle} />
          <TextInput style={styles.input} placeholder="Company Name" placeholderTextColor={colors.textDim} value={company} onChangeText={setCompany} />
          <TextInput style={styles.input} placeholder="Location (e.g. Lagos / Remote) *" placeholderTextColor={colors.textDim} value={location} onChangeText={setLocation} />
          <TextInput style={styles.input} placeholder="Salary Range" placeholderTextColor={colors.textDim} value={salary} onChangeText={setSalary} />
          <TextInput style={[styles.input, { minHeight: 88, textAlignVertical: 'top' }]} placeholder="Job Description *" placeholderTextColor={colors.textDim} value={description} onChangeText={setDescription} multiline />
          <GradientButton title="Publish Vacancy" onPress={handlePost} loading={posting} colors={['#0284c7', '#38bdf8']} />
        </View>

        <Text style={styles.section}>Your Listings ({jobs.length})</Text>
        {jobs.map((job) => (
          <View key={job.id} style={styles.jobRow}>
            <Pressable
              style={{ flex: 1 }}
              onPress={() =>
                router.push(`/employer/${job.id}?title=${encodeURIComponent(job.title)}` as never)
              }
            >
              <Text style={styles.jobTitle}>{job.title}</Text>
              <Text style={styles.jobSub}>
                {job.location} • {job.status === 'filled' ? 'Filled' : 'Open'} • {job.applicantsCount || 0} applicants
              </Text>
            </Pressable>
            <Pressable
              style={[styles.smallBtn, { backgroundColor: colors.brandSoft }]}
              onPress={() =>
                router.push(`/employer/${job.id}?title=${encodeURIComponent(job.title)}` as never)
              }
            >
              <Text style={[styles.smallText, { color: colors.brandBright }]}>ATS</Text>
            </Pressable>
            <Pressable
              style={styles.smallBtn}
              onPress={async () => {
                const next = job.status === 'filled' ? 'open' : 'filled';
                await updateJobStatus(job.id, next);
                setJobs((p) => p.map((j) => (j.id === job.id ? { ...j, status: next } : j)));
              }}
            >
              <Text style={styles.smallText}>{job.status === 'filled' ? 'Reopen' : 'Fill'}</Text>
            </Pressable>
            <Pressable
              style={[styles.smallBtn, { backgroundColor: colors.roseSoft }]}
              onPress={async () => {
                await deleteJobListing(job.id);
                setJobs((p) => p.filter((j) => j.id !== job.id));
              }}
            >
              <Ionicons name="trash-outline" size={16} color={colors.rose} />
            </Pressable>
          </View>
        ))}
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
  scroll: { padding: 14, gap: 10 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 8, marginLeft: 4 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14.5,
  },
  jobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  jobTitle: { color: colors.white, fontSize: 15, fontWeight: '700' },
  jobSub: { color: colors.textMuted, fontSize: 12.5, marginTop: 2 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.cyanSoft },
  smallText: { color: colors.cyan, fontSize: 12, fontWeight: '800' },
  adsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.brandSoft,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  adsIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(168,85,247,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adsTitle: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  adsSub: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
});
