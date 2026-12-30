import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  applyForJobListing,
  computeJobMatchScore,
  deleteJobListing,
  fetchJobs,
  fetchUserApplications,
  updateJobStatus,
  type JobApplication,
  type JobListing,
} from '../../src/lib/services';
import { router } from 'expo-router';
import { calculateProfileProgress } from '../../src/lib/profileProgress';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useSmartScrollChrome } from '../../src/store/useChromeStore';
import { BrandHeader } from '../../src/components/BrandHeader';
import { GradientButton } from '../../src/components/GradientButton';
import { SkeletonBox } from '../../src/components/Skeleton';
import { colors } from '../../src/theme/colors';

const FILTERS = ['All', 'Remote', 'Full-time', 'Part-time', 'Internship', 'Contract'] as const;

export default function JobsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { onScroll } = useSmartScrollChrome();
  const [tab, setTab] = useState<'discover' | 'applied'>('discover');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);

  const loadJobs = async () => {
    const [jList, aList] = await Promise.all([
      fetchJobs(),
      profile?.uid ? fetchUserApplications(profile.uid) : Promise.resolve([]),
    ]);
    setJobs(jList);
    setApps(aList);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadJobs();
  }, [profile?.uid]);

  const appliedIds = useMemo(() => new Set(apps.map((a) => a.jobId)), [apps]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (filter !== 'All' && job.type !== filter) return false;
      if (q && !`${job.title} ${job.company} ${job.location}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [jobs, filter, search]);

  const submitApplicationNow = async () => {
    if (!profile || !selectedJob || selectedJob.status === 'filled') return;
    setApplying(true);
    try {
      await applyForJobListing(selectedJob, profile, coverLetter);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setApps((prev) => [
        {
          id: `local_${Date.now()}`,
          jobId: selectedJob.id,
          jobTitle: selectedJob.title,
          company: selectedJob.company,
          status: 'pending',
          applicantId: profile.uid,
          applicantName: profile.fullName,
          appliedAt: Date.now(),
        },
        ...prev,
      ]);
      setCoverLetter('');
      setSelectedJob(null);
      Alert.alert('Application Sent!', 'Your profile has been sent to the employer.');
    } catch {
      Alert.alert('Error', 'Could not submit application.');
    } finally {
      setApplying(false);
    }
  };

  const handleApply = async () => {
    if (!profile || !selectedJob || selectedJob.status === 'filled') return;
    const { percentage, missing } = calculateProfileProgress(profile);
    if (percentage < 60) {
      Alert.alert(
        `Profile ${percentage}% Complete`,
        `Employers prefer complete profiles. Missing: ${missing.slice(0, 3).join(', ')}.`,
        [
          {
            text: 'Update Profile',
            onPress: () => {
              setSelectedJob(null);
              router.push('/edit-profile');
            },
          },
          { text: 'Apply Anyway', onPress: () => void submitApplicationNow() },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }
    await submitApplicationNow();
  };

  const handleOwnerAction = async (job: JobListing) => {
    const isFilled = job.status === 'filled';
    Alert.alert(job.title, 'Manage your vacancy', [
      {
        text: isFilled ? 'Reopen Vacancy' : 'Mark as Filled',
        onPress: async () => {
          const next = isFilled ? 'open' : 'filled';
          await updateJobStatus(job.id, next);
          setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: next } : j)));
          setSelectedJob((prev) => (prev?.id === job.id ? { ...prev, status: next } : prev));
        },
      },
      {
        text: 'Delete Vacancy',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Delete Job?', 'This cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                await deleteJobListing(job.id);
                setJobs((prev) => prev.filter((j) => j.id !== job.id));
                setSelectedJob(null);
              },
            },
          ]);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.root}>
      <BrandHeader title="Jobs" showLogo={false} collapsible />

      {/* Mobile-First Native Search + Segmented Tabs */}
      <View style={styles.topPanel}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textDim} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search roles, companies, cities..."
            placeholderTextColor={colors.textDim}
            value={search}
            onChangeText={setSearch}
          />
          {Boolean(search) && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, tab === 'discover' && styles.segActive]}
            onPress={() => setTab('discover')}
          >
            <Text style={[styles.segText, tab === 'discover' && { color: colors.white }]}>
              Discover ({filteredJobs.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'applied' && styles.segActive]}
            onPress={() => setTab('applied')}
          >
            <Text style={[styles.segText, tab === 'applied' && { color: colors.white }]}>
              Applied ({apps.length})
            </Text>
          </Pressable>
        </View>

        {tab === 'discover' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {FILTERS.map((f) => {
              const active = filter === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setFilter(f);
                  }}
                  style={[styles.pill, active && styles.pillActive]}
                >
                  <Text style={[styles.pillText, active && { color: colors.bg }]}>{f}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {loading ? (
        <View style={{ padding: 14, gap: 12 }}>
          {[1, 2, 3, 4].map((i) => (
            <SkeletonBox key={i} style={{ width: '100%', height: 132, borderRadius: 20 }} />
          ))}
        </View>
      ) : tab === 'discover' ? (
        <FlatList
          data={filteredJobs}
          keyExtractor={(j) => j.id}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadJobs();
              }}
              tintColor={colors.cyan}
            />
          }
          renderItem={({ item, index }) => {
            const match = computeJobMatchScore(item, profile?.skills);
            const isFilled = item.status === 'filled';
            const isApplied = appliedIds.has(item.id);
            const isOwner = Boolean(profile?.uid && item.companyId === profile.uid);

            return (
              <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 40).duration(260)}>
                <Pressable
                  style={({ pressed }) => [styles.jobCard, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedJob(item);
                  }}
                >
                  <View style={styles.jobHeader}>
                    <View style={styles.companyIcon}>
                      <Text style={styles.companyInit}>
                        {(item.logo || item.company || 'J').slice(0, 2).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.jobTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text style={styles.companyName} numberOfLines={1}>
                        {item.company}
                      </Text>
                    </View>

                    {isOwner ? (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          void handleOwnerAction(item);
                        }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
                      </Pressable>
                    ) : (
                      <View style={styles.matchPill}>
                        <Ionicons name="sparkles" size={11} color={colors.emerald} />
                        <Text style={styles.matchText}>{match}%</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaChip}>
                      <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                      <Text style={styles.metaText} numberOfLines={1}>{item.location}</Text>
                    </View>
                    <View style={styles.metaChip}>
                      <Text style={styles.metaText}>{item.type}</Text>
                    </View>
                    {Boolean(item.salary) && (
                      <View style={[styles.metaChip, { backgroundColor: colors.emeraldSoft, borderColor: 'rgba(16,185,129,0.28)' }]}>
                        <Text style={[styles.metaText, { color: colors.emerald, fontWeight: '800' }]}>
                          {item.salary}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.jobFooter}>
                    {isFilled ? (
                      <View style={[styles.statusTag, { backgroundColor: colors.emeraldSoft }]}>
                        <Ionicons name="checkmark-circle" size={13} color={colors.emerald} />
                        <Text style={[styles.statusTagText, { color: colors.emerald }]}>Filled</Text>
                      </View>
                    ) : isApplied ? (
                      <View style={[styles.statusTag, { backgroundColor: colors.cyanSoft }]}>
                        <Ionicons name="checkmark-done" size={13} color={colors.cyan} />
                        <Text style={[styles.statusTagText, { color: colors.cyan }]}>Applied</Text>
                      </View>
                    ) : (
                      <Text style={styles.applicantsText}>
                        {item.applicantsCount || 0} applicants
                      </Text>
                    )}
                    <Text style={styles.ctaMini}>View & Apply →</Text>
                  </View>
                </Pressable>
              </Animated.View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="briefcase-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No matching jobs</Text>
              <Text style={styles.emptySub}>Try another keyword or clear your filter.</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={apps}
          keyExtractor={(a) => a.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.jobCard}>
              <Text style={styles.jobTitle}>{item.jobTitle || 'Role'}</Text>
              <Text style={styles.companyName}>{item.company}</Text>
              <View style={[styles.statusTag, { backgroundColor: colors.brandSoft, alignSelf: 'flex-start', marginTop: 8 }]}>
                <Text style={[styles.statusTagText, { color: colors.brandBright, textTransform: 'capitalize' }]}>
                  Status: {item.status}
                </Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No applications yet</Text>
              <Text style={styles.emptySub}>Apply to open roles from the Discover tab.</Text>
            </View>
          }
        />
      )}

      {/* Slide-Up Native Job Details & Quick Apply Sheet */}
      <Modal
        visible={Boolean(selectedJob)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedJob(null)}
      >
        {selectedJob && (
          <View style={styles.sheetBackdrop}>
            <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
              <View style={styles.handle} />
              <View style={styles.sheetHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.sheetTitle}>{selectedJob.title}</Text>
                  <Text style={styles.companyName}>
                    {selectedJob.company} • {selectedJob.location}
                  </Text>
                </View>
                <Pressable onPress={() => setSelectedJob(null)} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={colors.white} />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                <View style={[styles.metaRow, { marginBottom: 14 }]}>
                  <View style={styles.metaChip}>
                    <Text style={styles.metaText}>{selectedJob.type}</Text>
                  </View>
                  {Boolean(selectedJob.salary) && (
                    <View style={[styles.metaChip, { backgroundColor: colors.emeraldSoft }]}>
                      <Text style={[styles.metaText, { color: colors.emerald, fontWeight: '800' }]}>
                        {selectedJob.salary}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={styles.sectionLabel}>About this role</Text>
                <Text style={styles.descText}>{selectedJob.description}</Text>

                {selectedJob.status !== 'filled' && !appliedIds.has(selectedJob.id) && (
                  <>
                    <Text style={[styles.sectionLabel, { marginTop: 18 }]}>
                      Short Note / Cover Letter (Optional)
                    </Text>
                    <TextInput
                      style={styles.coverInput}
                      placeholder="Briefly explain why you're a great fit..."
                      placeholderTextColor={colors.textDim}
                      value={coverLetter}
                      onChangeText={setCoverLetter}
                      multiline
                    />
                  </>
                )}
              </ScrollView>

              {selectedJob.status === 'filled' ? (
                <GradientButton
                  title="Position Filled"
                  onPress={() => {}}
                  disabled
                  colors={['#334155', '#1e293b']}
                  style={{ marginTop: 14 }}
                />
              ) : appliedIds.has(selectedJob.id) ? (
                <GradientButton
                  title="Already Applied"
                  onPress={() => {}}
                  disabled
                  colors={['#059669', '#047857']}
                  style={{ marginTop: 14 }}
                />
              ) : (
                <GradientButton
                  title="Submit Quick Application"
                  onPress={handleApply}
                  loading={applying}
                  colors={['#0284c7', '#38bdf8']}
                  style={{ marginTop: 14 }}
                />
              )}
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topPanel: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.input,
    borderRadius: 13,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.white, fontSize: 14 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 3,
    gap: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segActive: { backgroundColor: '#0284c7' },
  segText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700' },
  filterRow: { gap: 8, paddingRight: 10 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.cyan, borderColor: colors.cyan },
  pillText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
  list: { padding: 14, gap: 12, paddingBottom: 24 },
  jobCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  jobHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  companyIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyInit: { color: colors.cyan, fontSize: 15, fontWeight: '900' },
  jobTitle: { color: colors.white, fontSize: 15.5, fontWeight: '800', lineHeight: 20 },
  companyName: { color: colors.cyan, fontSize: 13, fontWeight: '600', marginTop: 2 },
  matchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.emeraldSoft,
  },
  matchText: { color: colors.emerald, fontSize: 11, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaText: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' },
  jobFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusTagText: { fontSize: 11.5, fontWeight: '800' },
  applicantsText: { color: colors.textMuted, fontSize: 12 },
  ctaMini: { color: colors.cyan, fontSize: 12.5, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 64, gap: 8 },
  emptyTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  emptySub: { color: colors.textMuted, fontSize: 13.5 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  sheetTitle: { color: colors.white, fontSize: 20, fontWeight: '900' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  descText: { color: colors.textSecondary, fontSize: 14.5, lineHeight: 22 },
  coverInput: {
    backgroundColor: colors.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    color: colors.white,
    minHeight: 88,
    textAlignVertical: 'top',
  },
});
