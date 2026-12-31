import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  becomeEmployerAccount,
  createJobListing,
  deleteJobListing,
  fetchJobs,
  parseSmartJobListings,
  updateJobStatus,
  type JobListing,
  type ParsedJobDraft,
} from '../../src/lib/services';
import { getProfileViewsCount } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { GradientButton } from '../../src/components/GradientButton';
import { showToast } from '../../src/components/ToastBanner';
import { colors } from '../../src/theme/colors';

const JOB_TYPES: JobListing['type'][] = ['Full-time', 'Part-time', 'Contract', 'Remote', 'Internship'];

export default function EmployerScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [department, setDepartment] = useState('');
  const [type, setType] = useState<JobListing['type']>('Full-time');
  const [location, setLocation] = useState('');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [posting, setPosting] = useState(false);

  // Smart Job Import
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedJobDraft[]>([]);
  const [importing, setImporting] = useState(false);

  const isEmployer = profile?.accountType === 'employer' || profile?.role === 'admin';

  const load = async () => {
    if (!profile?.uid) return;
    const all = await fetchJobs(120);
    setJobs(all.filter((j) => j.companyId === profile.uid || j.employerId === profile.uid));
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
          department: department.trim() || undefined,
          location: location.trim(),
          type,
          salary: salary.trim() || 'Competitive',
          description: description.trim(),
        },
        profile.uid
      );
      setTitle('');
      setDepartment('');
      setLocation('');
      setSalary('');
      setDescription('');
      await load();
      showToast('Vacancy published!', 'success');
    } finally {
      setPosting(false);
    }
  };

  const pickTextFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['text/plain', 'text/markdown', 'application/json', '*/*'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      const content = await FileSystem.readAsStringAsync(res.assets[0].uri).catch(() => '');
      if (content) {
        setImportText(content);
        setParsedPreview(parseSmartJobListings(content, company.trim() || profile?.fullName || 'Employer'));
      }
    }
  };

  const handlePublishParsed = async () => {
    if (!profile) return;
    const drafts =
      parsedPreview.length > 0
        ? parsedPreview
        : parseSmartJobListings(importText, company.trim() || profile.fullName);
    if (drafts.length === 0) {
      Alert.alert('Nothing to Import', 'Paste any job description text (separate multiple roles with ---) or upload a .txt/.md/.json file.');
      return;
    }
    setImporting(true);
    try {
      for (const d of drafts.slice(0, 15)) {
        await createJobListing(
          {
            title: d.title,
            company: d.company || company.trim() || profile.fullName,
            department: d.department,
            location: d.location,
            type: d.type,
            salary: d.salary,
            description: d.description,
          },
          profile.uid
        );
      }
      setImportText('');
      setParsedPreview([]);
      setImportOpen(false);
      await load();
      showToast(`Imported ${Math.min(drafts.length, 15)} job role(s)!`, 'success');
    } finally {
      setImporting(false);
    }
  };

  if (!isEmployer && profile) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </Pressable>
          <Text style={styles.title}>Employer Hub</Text>
          <View style={{ width: 30 }} />
        </View>
        <View style={{ padding: 20 }}>
          <View style={[styles.card, { alignItems: 'center', padding: 22 }]}>
            <Ionicons name="business" size={38} color={colors.cyan} />
            <Text style={{ color: colors.white, fontSize: 19, fontWeight: '900' }}>
              Switch to Employer Mode
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13.5, textAlign: 'center', lineHeight: 20 }}>
              Enable Employer Mode to post job vacancies, manage candidates across all roles in the Kanban ATS, and showcase your company storefront.
            </Text>
            <GradientButton
              title="Enable Employer Account"
              onPress={async () => {
                await becomeEmployerAccount(profile.uid);
                setProfile({ ...profile, accountType: 'employer', isProfessional: true });
              }}
              colors={['#0284c7', '#38bdf8']}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      </View>
    );
  }

  const activeJobsCount = jobs.filter((j) => j.status !== 'filled').length;
  const totalApplicants = jobs.reduce((s, j) => s + Number(j.applicantsCount || 0), 0);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Employer Hub & ATS</Text>
        <Pressable onPress={() => setImportOpen(true)} style={{ padding: 6 }}>
          <Ionicons name="sparkles-outline" size={20} color={colors.cyan} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        {/* Employer KPI Summary Cards */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiVal, { color: colors.cyan }]}>{activeJobsCount}</Text>
            <Text style={styles.kpiLbl}>Active Jobs</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiVal, { color: colors.brandBright }]}>{totalApplicants}</Text>
            <Text style={styles.kpiLbl}>Applicants</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiVal, { color: colors.emerald }]}>
              {getProfileViewsCount(profile)}
            </Text>
            <Text style={styles.kpiLbl}>Brand Views</Text>
          </View>
        </View>

        {/* Cross-Job ATS Kanban + Storefront + Ads Quick Links */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            style={[styles.quickTile, { borderColor: colors.cyan }]}
            onPress={() => router.push('/employer/ats' as never)}
          >
            <Ionicons name="albums-outline" size={18} color={colors.cyan} />
            <Text style={styles.quickTxt}>Cross-Job ATS</Text>
          </Pressable>
          <Pressable
            style={[styles.quickTile, { borderColor: colors.brandBright }]}
            onPress={() => router.push('/employer-ads')}
          >
            <Ionicons name="megaphone-outline" size={18} color={colors.brandBright} />
            <Text style={styles.quickTxt}>Sponsored Ads</Text>
          </Pressable>
          {profile?.username && (
            <Pressable
              style={[styles.quickTile, { borderColor: colors.emerald }]}
              onPress={() => router.push(`/company/${profile.username}` as never)}
            >
              <Ionicons name="storefront-outline" size={18} color={colors.emerald} />
              <Text style={styles.quickTxt}>Storefront</Text>
            </Pressable>
          )}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <Text style={styles.section}>Post New Vacancy</Text>
          <Pressable onPress={() => setImportOpen(true)}>
            <Text style={{ color: colors.cyan, fontSize: 12.5, fontWeight: '800' }}>
              ✨ Smart Text / File Import
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <TextInput style={styles.input} placeholder="Job Title *" placeholderTextColor={colors.textDim} value={title} onChangeText={setTitle} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Company Name" placeholderTextColor={colors.textDim} value={company} onChangeText={setCompany} />
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Department" placeholderTextColor={colors.textDim} value={department} onChangeText={setDepartment} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {JOB_TYPES.map((jt) => (
              <Pressable
                key={jt}
                style={[styles.typeChip, type === jt && styles.typeChipActive]}
                onPress={() => setType(jt)}
              >
                <Text style={[styles.typeTxt, type === jt && { color: colors.white }]}>{jt}</Text>
              </Pressable>
            ))}
          </ScrollView>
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
                {job.type} • {job.location} • {job.status === 'filled' ? 'Filled' : 'Open'} • {job.applicantsCount || 0} applicants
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

      {/* Smart Unstructured Job Import Modal */}
      <Modal visible={importOpen} transparent animationType="slide" onRequestClose={() => setImportOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.82)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, gap: 11, maxHeight: '85%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.title}>Smart Job Import</Text>
              <Pressable onPress={() => setImportOpen(false)}>
                <Ionicons name="close" size={22} color={colors.white} />
              </Pressable>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              Paste any raw job description (separate multiple roles with ---), pipe-separated lines, or load a .txt / .md / .json file.
            </Text>

            <Pressable style={styles.fileBtn} onPress={() => void pickTextFile()}>
              <Ionicons name="document-text-outline" size={17} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontSize: 13, fontWeight: '800' }}>
                Upload .txt / .md / .json File
              </Text>
            </Pressable>

            <TextInput
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
              multiline
              placeholder={'Role: Product Designer\nLocation: Lagos / Remote\nSalary: ₦550k\nDesign intuitive mobile experiences...'}
              placeholderTextColor={colors.textDim}
              value={importText}
              onChangeText={(txt) => {
                setImportText(txt);
                setParsedPreview(parseSmartJobListings(txt, company.trim() || profile?.fullName || 'Employer'));
              }}
            />

            {parsedPreview.length > 0 && (
              <View style={{ backgroundColor: colors.card, borderRadius: 12, padding: 10, gap: 4, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.emerald, fontSize: 12, fontWeight: '800' }}>
                  Detected {parsedPreview.length} role(s) ready to publish:
                </Text>
                {parsedPreview.slice(0, 3).map((d, idx) => (
                  <Text key={idx} style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                    • {d.title} ({d.type} • {d.location} • {d.salary})
                  </Text>
                ))}
              </View>
            )}

            <GradientButton
              title={`Publish ${parsedPreview.length || ''} Imported Role(s)`}
              onPress={() => void handlePublishParsed()}
              loading={importing}
              colors={['#0284c7', '#38bdf8']}
            />
          </View>
        </View>
      </Modal>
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
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 15,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiVal: { fontSize: 21, fontWeight: '900' },
  kpiLbl: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  quickTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
  },
  quickTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginLeft: 4 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border },
  input: {
    backgroundColor: colors.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    fontSize: 14,
  },
  typeChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeChipActive: { backgroundColor: '#0284c7', borderColor: colors.cyan },
  typeTxt: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800' },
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
  jobSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  smallBtn: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.cyanSoft },
  smallText: { color: colors.cyan, fontSize: 12, fontWeight: '800' },
  fileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.35)',
  },
});
