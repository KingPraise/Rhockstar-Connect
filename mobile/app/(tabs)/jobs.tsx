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
import { router, useLocalSearchParams } from 'expo-router';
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
import { formatLocation, timeAgo } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useSmartScrollChrome } from '../../src/store/useChromeStore';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { BrandHeader } from '../../src/components/BrandHeader';
import { GradientButton } from '../../src/components/GradientButton';
import { promptPremiumLock } from '../../src/components/PremiumLockModal';
import { SkeletonBox } from '../../src/components/Skeleton';
import { showToast } from '../../src/components/ToastBanner';
import { colors } from '../../src/theme/colors';

const FILTERS = ['All', 'Remote', 'Full-time', 'Part-time', 'Internship', 'Contract'] as const;

function friendlyTrackerMeta(status?: string): {
  label: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  switch (status) {
    case 'screening':
    case 'reviewed':
      return { label: 'Viewed by Employer', color: colors.cyan, icon: 'eye-outline' };
    case 'interview':
    case 'interviewing':
      return { label: 'Interview Stage', color: colors.amber, icon: 'videocam-outline' };
    case 'accepted':
      return { label: 'Offer Extended', color: colors.emerald, icon: 'ribbon-outline' };
    case 'hired':
      return { label: 'Hired 🎉', color: '#06b6d4', icon: 'trophy-outline' };
    case 'rejected':
      return { label: 'Not Selected', color: colors.rose, icon: 'close-circle-outline' };
    default:
      return { label: 'Submitted • Pending Review', color: '#a78bfa', icon: 'time-outline' };
  }
}

export default function JobsScreen() {
  const insets = useSafeAreaInsets();
  const { jobId: deepJobId } = useLocalSearchParams<{ jobId?: string }>();
  const { profile } = useAuthStore();
  const { onScroll } = useSmartScrollChrome();
  const [tab, setTab] = useState<'discover' | 'recommended' | 'applied'>('discover');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [maxFetch, setMaxFetch] = useState(50);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [missingChecklist, setMissingChecklist] = useState<string[] | null>(null);

  const isPaid =
    profile?.role === 'admin' ||
    profile?.subscriptionTier === 'pro' ||
    profile?.subscriptionTier === 'elite';

  const loadJobs = async (limitVal = maxFetch) => {
    const [jList, aList] = await Promise.all([
      fetchJobs(limitVal),
      profile?.uid ? fetchUserApplications(profile.uid) : Promise.resolve([]),
    ]);
    setJobs(jList);
    setApps(aList);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadJobs(maxFetch);
  }, [profile?.uid, maxFetch]);

  // Open ?jobId= deep-linked job automatically once loaded
  useEffect(() => {
    if (!deepJobId || jobs.length === 0) return;
    const found = jobs.find((j) => j.id === deepJobId);
    if (found) setSelectedJob(found);
  }, [deepJobId, jobs.length]);

  const appliedIds = useMemo(() => new Set(apps.map((a) => a.jobId)), [apps]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (filter === 'Remote') {
        if (job.type !== 'Remote' && !/remote/i.test(job.location || '')) return false;
      } else if (filter !== 'All' && job.type !== filter) {
        return false;
      }
      if (
        q &&
        !`${job.title} ${job.company} ${job.location} ${job.department || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, filter, search]);

  const recommendedJobs = useMemo(() => {
    return [...filteredJobs]
      .filter(
        (j) =>
          j.status !== 'filled' &&
          (computeJobMatchScore(j, profile?.skills) >= 58 ||
            /\b(senior|lead|manager|engineer|designer|product)\b/i.test(j.title))
      )
      .sort(
        (a, b) =>
          computeJobMatchScore(b, profile?.skills) - computeJobMatchScore(a, profile?.skills)
      );
  }, [filteredJobs, profile?.skills]);

  const checkReadiness = (): string[] => {
    if (!profile) return [];
    const missing: string[] = [];
    if (!profile.headline?.trim()) missing.push('Professional Headline');
    if (!profile.bio || profile.bio.trim().length < 10) missing.push('Short Bio (10+ characters)');
    if (!formatLocation(profile.location)) missing.push('City & State Location');
    if (!profile.skills || profile.skills.length === 0) missing.push('At least 1 Skill');
    return missing;
  };

  const handleApply = async () => {
    if (!profile) {
      setSelectedJob(null);
      promptGuestAuth('apply for jobs');
      return;
    }
    if (!selectedJob || selectedJob.status === 'filled') return;

    // 1. Featured Job Pro/Elite lock
    if (selectedJob.isFeatured && !isPaid) {
      setSelectedJob(null);
      promptPremiumLock(
        'Featured Priority Role',
        'Featured priority vacancies are reserved for Rhockstar Pro & Elite members.'
      );
      return;
    }

    // 2. Free-tier 2-application allowance (+ referral extraJobApps bonus)
    const freeCap = 2 + Number(profile.extraJobApps || 0);
    if (!isPaid && apps.length >= freeCap) {
      setSelectedJob(null);
      promptPremiumLock(
        'Free Application Limit Reached',
        `Free accounts include ${freeCap} job applications. Upgrade to Pro or Elite (or invite friends!) for unlimited applications.`
      );
      return;
    }

    // 3. Hard Profile Readiness Gate (matching CompleteProfileToApplyModal on Web)
    const missing = checkReadiness();
    if (missing.length > 0) {
      setMissingChecklist(missing);
      return;
    }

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
          resumeUrl: profile.resumeUrl,
          status: 'pending',
          applicantId: profile.uid,
          applicantName: profile.fullName,
          appliedAt: Date.now(),
        },
        ...prev,
      ]);
      setCoverLetter('');
      setSelectedJob(null);
      showToast('Application submitted to employer!', 'success');
    } catch {
      Alert.alert('Error', 'Could not submit application.');
    } finally {
      setApplying(false);
    }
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

  const activeJobFeed = tab === 'recommended' ? recommendedJobs : filteredJobs;

  return (
    <View style={styles.root}>
      <BrandHeader title="Jobs" showLogo={false} collapsible />

      <View style={styles.topPanel}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[styles.searchBar, { flex: 1 }]}>
            <Ionicons name="search" size={18} color={colors.textDim} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search roles, companies, Remote..."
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
          <Pressable
            style={styles.postJobBtn}
            onPress={() => {
              if (!profile) {
                promptGuestAuth('post a job vacancy');
                return;
              }
              router.push('/jobs-post' as never);
            }}
          >
            <Ionicons name="add" size={20} color={colors.white} />
          </Pressable>
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, tab === 'discover' && styles.segActive]}
            onPress={() => setTab('discover')}
          >
            <Text style={[styles.segText, tab === 'discover' && { color: colors.white }]} numberOfLines={1}>
              Discover ({filteredJobs.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'recommended' && styles.segActive]}
            onPress={() => setTab('recommended')}
          >
            <Text style={[styles.segText, tab === 'recommended' && { color: colors.white }]} numberOfLines={1}>
              For You ({recommendedJobs.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'applied' && styles.segActive]}
            onPress={() => setTab('applied')}
          >
            <Text style={[styles.segText, tab === 'applied' && { color: colors.white }]} numberOfLines={1}>
              Applied ({apps.length})
            </Text>
          </Pressable>
        </View>

        {tab !== 'applied' && (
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
      ) : tab !== 'applied' ? (
        <FlatList
          data={activeJobFeed}
          keyExtractor={(j) => j.id}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.list}
          onEndReached={() => {
            if (jobs.length >= maxFetch) setMaxFetch((m) => m + 30);
          }}
          onEndReachedThreshold={0.4}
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
            const isOwner = Boolean(
              profile?.uid && (item.companyId === profile.uid || item.employerId === profile.uid)
            );

            return (
              <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 35).duration(240)}>
                <Pressable
                  style={({ pressed }) => [
                    styles.jobCard,
                    deepJobId === item.id && { borderColor: colors.cyan },
                    pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                  ]}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.jobTitle, { flex: 1 }]} numberOfLines={2}>
                          {item.title}
                        </Text>
                        {item.isFeatured && (
                          <View style={styles.featBadge}>
                            <Ionicons name="star" size={10} color={colors.amber} />
                            <Text style={styles.featTxt}>FEATURED</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.companyName} numberOfLines={1}>
                        {item.company}
                        {item.department ? ` • ${item.department}` : ''}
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
          renderItem={({ item }) => {
            const tracker = friendlyTrackerMeta(item.status);
            return (
              <View style={styles.jobCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.jobTitle}>{item.jobTitle || 'Role'}</Text>
                    <Text style={styles.companyName}>{item.company}</Text>
                  </View>
                  <Text style={{ color: colors.textDim, fontSize: 11.5 }}>{timeAgo(item.appliedAt)}</Text>
                </View>

                <View
                  style={[
                    styles.statusTag,
                    {
                      backgroundColor: `${tracker.color}20`,
                      alignSelf: 'flex-start',
                      borderWidth: 1,
                      borderColor: `${tracker.color}55`,
                    },
                  ]}
                >
                  <Ionicons name={tracker.icon} size={13} color={tracker.color} />
                  <Text style={[styles.statusTagText, { color: tracker.color }]}>
                    {tracker.label}
                  </Text>
                </View>

                {Boolean(item.resumeUrl) && (
                  <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '700' }}>
                    📎 CV / Resume attached
                  </Text>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={44} color={colors.textDim} />
              <Text style={styles.emptyTitle}>No applications yet</Text>
              <Text style={styles.emptySub}>Apply to open roles from Discover or For You.</Text>
            </View>
          }
        />
      )}

      {/* Slide-Up Job Details & Quick Apply Sheet */}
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
                  {Boolean(selectedJob.department) && (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaText}>{selectedJob.department}</Text>
                    </View>
                  )}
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
                    <View style={styles.cvNotice}>
                      <Ionicons
                        name={profile?.resumeUrl ? 'document-attach' : 'alert-circle-outline'}
                        size={16}
                        color={profile?.resumeUrl ? colors.emerald : colors.amber}
                      />
                      <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 12.5 }}>
                        {profile?.resumeUrl
                          ? 'Your uploaded Resume PDF will be attached automatically.'
                          : 'No Resume PDF uploaded yet — you can add one in Edit Profile → Pro Mode.'}
                      </Text>
                    </View>

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>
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
                  onPress={() => void handleApply()}
                  loading={applying}
                  colors={['#0284c7', '#38bdf8']}
                  style={{ marginTop: 14 }}
                />
              )}
            </View>
          </View>
        )}
      </Modal>

      {/* Hard Profile Readiness Gate Modal */}
      <Modal
        visible={Boolean(missingChecklist)}
        transparent
        animationType="fade"
        onRequestClose={() => setMissingChecklist(null)}
      >
        <View style={styles.readyBackdrop}>
          <View style={styles.readyCard}>
            <Ionicons name="person-circle-outline" size={40} color={colors.cyan} />
            <Text style={{ color: colors.white, fontSize: 18.5, fontWeight: '900', textAlign: 'center' }}>
              Complete Profile to Apply
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
              Employers require a complete candidate profile before reviewing applications. Please add:
            </Text>
            <View style={{ width: '100%', gap: 6, backgroundColor: colors.card, padding: 12, borderRadius: 14 }}>
              {(missingChecklist || []).map((m) => (
                <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="ellipse" size={7} color={colors.amber} />
                  <Text style={{ color: colors.white, fontSize: 13, fontWeight: '700' }}>{m}</Text>
                </View>
              ))}
            </View>
            <GradientButton
              title="Complete My Profile Now"
              onPress={() => {
                setMissingChecklist(null);
                setSelectedJob(null);
                router.push('/edit-profile');
              }}
              colors={['#0284c7', '#38bdf8']}
              style={{ width: '100%' }}
            />
            <Pressable onPress={() => setMissingChecklist(null)} style={{ paddingVertical: 4 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12.5, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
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
  postJobBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  segText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800' },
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
  jobTitle: { color: colors.white, fontSize: 15, fontWeight: '800', lineHeight: 20 },
  featBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.amberSoft,
  },
  featTxt: { color: colors.amber, fontSize: 9.5, fontWeight: '900' },
  companyName: { color: colors.cyan, fontSize: 12.5, fontWeight: '600', marginTop: 2 },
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
  cvNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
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
  readyBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  readyCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.4)',
  },
});
