import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  fetchEmployerApplications,
  fetchJobs,
  getOrCreateChat,
  updateApplicationStatus,
  type JobApplication,
  type JobListing,
} from '../../src/lib/services';
import { timeAgo } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { showToast } from '../../src/components/ToastBanner';
import { colors } from '../../src/theme/colors';

const KANBAN_COLUMNS = [
  { key: 'pending', label: 'Applied', color: '#94a3b8' },
  { key: 'screening', label: 'Screening', color: '#818cf8' },
  { key: 'reviewed', label: 'Reviewed', color: '#38bdf8' },
  { key: 'interviewing', label: 'Interview', color: '#f59e0b' },
  { key: 'accepted', label: 'Offered', color: '#10b981' },
  { key: 'hired', label: 'Hired', color: '#06b6d4' },
  { key: 'rejected', label: 'Not Selected', color: '#f43f5e' },
];

export default function CrossJobATSKanbanScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [movingApp, setMovingApp] = useState<JobApplication | null>(null);

  const load = async () => {
    if (!profile?.uid) return;
    setLoading(true);
    const [allJobs, empApps] = await Promise.all([
      fetchJobs(120),
      fetchEmployerApplications(profile.uid),
    ]);
    setJobs(allJobs.filter((j) => j.companyId === profile.uid || j.employerId === profile.uid));
    setApps(empApps);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [profile?.uid]);

  const filteredApps = useMemo(
    () => (selectedJobId === 'all' ? apps : apps.filter((a) => a.jobId === selectedJobId)),
    [apps, selectedJobId]
  );

  const applyStage = async (app: JobApplication, nextStage: string) => {
    setMovingApp(null);
    void Haptics.selectionAsync();
    setApps((prev) => prev.map((a) => (a.id === app.id ? { ...a, status: nextStage } : a)));
    await updateApplicationStatus(app.id, nextStage, {
      applicantId: app.applicantId,
      jobTitle: app.jobTitle,
      company: app.company,
      jobId: app.jobId,
    });
    showToast(`Moved ${app.applicantName} to ${nextStage}`, 'success');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Cross-Job ATS Kanban</Text>
          <Text style={styles.sub}>
            {filteredApps.length} candidate(s) across {jobs.length} role(s)
          </Text>
        </View>
        <Pressable onPress={() => void load()} style={{ padding: 6 }}>
          <Ionicons name="refresh" size={19} color={colors.cyan} />
        </Pressable>
      </View>

      {/* Job Selector Dropdown / Pills */}
      <View style={styles.jobFilterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Pressable
            style={[styles.jobPill, selectedJobId === 'all' && styles.jobPillActive]}
            onPress={() => setSelectedJobId('all')}
          >
            <Text style={[styles.jobPillTxt, selectedJobId === 'all' && { color: colors.white }]}>
              All Jobs ({apps.length})
            </Text>
          </Pressable>
          {jobs.map((j) => {
            const cnt = apps.filter((a) => a.jobId === j.id).length;
            const active = selectedJobId === j.id;
            return (
              <Pressable
                key={j.id}
                style={[styles.jobPill, active && styles.jobPillActive]}
                onPress={() => setSelectedJobId(j.id)}
              >
                <Text style={[styles.jobPillTxt, active && { color: colors.white }]} numberOfLines={1}>
                  {j.title} ({cnt})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.cyan} />
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ padding: 14, gap: 12 }}
        >
          {KANBAN_COLUMNS.map((col) => {
            const colApps = filteredApps.filter((a) => (a.status || 'pending') === col.key);
            return (
              <View key={col.key} style={styles.column}>
                <View style={[styles.colHeader, { borderBottomColor: `${col.color}66` }]}>
                  <View style={[styles.colDot, { backgroundColor: col.color }]} />
                  <Text style={styles.colTitle}>{col.label}</Text>
                  <Text style={[styles.colCount, { color: col.color }]}>{colApps.length}</Text>
                </View>

                <ScrollView contentContainerStyle={{ gap: 9, padding: 10 }}>
                  {colApps.map((app) => (
                    <View key={app.id} style={styles.card}>
                      <Pressable
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}
                        onPress={() => router.push(`/user/${app.applicantId}`)}
                      >
                        <Avatar uri={app.applicantAvatar} name={app.applicantName} size={36} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.candName} numberOfLines={1}>{app.applicantName}</Text>
                          <Text style={styles.candRole} numberOfLines={1}>
                            {app.jobTitle || 'Role'} • {timeAgo(app.appliedAt)}
                          </Text>
                        </View>
                      </Pressable>

                      <View style={styles.cardActions}>
                        <Pressable style={styles.moveBtn} onPress={() => setMovingApp(app)}>
                          <Ionicons name="swap-horizontal" size={13} color={colors.white} />
                          <Text style={styles.moveTxt}>Stage</Text>
                        </Pressable>
                        <Pressable
                          style={styles.iconBtn}
                          onPress={async () => {
                            if (!profile) return;
                            const chat = await getOrCreateChat(profile.uid, app.applicantId);
                            router.push(`/chat/${chat.id}`);
                          }}
                        >
                          <Ionicons name="chatbubble-outline" size={14} color={colors.cyan} />
                        </Pressable>
                        {Boolean(app.resumeUrl) && (
                          <Pressable
                            style={styles.iconBtn}
                            onPress={() => void Linking.openURL(app.resumeUrl!)}
                          >
                            <Ionicons name="document-text-outline" size={14} color={colors.emerald} />
                          </Pressable>
                        )}
                      </View>
                    </View>
                  ))}
                  {colApps.length === 0 && (
                    <Text style={{ color: colors.textDim, fontSize: 12, textAlign: 'center', paddingVertical: 18 }}>
                      Empty stage
                    </Text>
                  )}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Stage Picker Sheet */}
      <Modal
        visible={Boolean(movingApp)}
        transparent
        animationType="slide"
        onRequestClose={() => setMovingApp(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMovingApp(null)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]} onPress={(e) => e.stopPropagation()}>
            <Text style={{ color: colors.white, fontSize: 16.5, fontWeight: '900', marginBottom: 8 }}>
              Move {movingApp?.applicantName} to Stage
            </Text>
            {KANBAN_COLUMNS.map((st) => (
              <Pressable
                key={st.key}
                style={styles.stageOpt}
                onPress={() => movingApp && void applyStage(movingApp, st.key)}
              >
                <View style={[styles.colDot, { backgroundColor: st.color }]} />
                <Text style={{ flex: 1, color: colors.white, fontSize: 14.5, fontWeight: '700' }}>
                  {st.label}
                </Text>
                {movingApp?.status === st.key && (
                  <Ionicons name="checkmark-circle" size={18} color={st.color} />
                )}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 16.5, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 11.5 },
  jobFilterBar: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  jobPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 210,
  },
  jobPillActive: { backgroundColor: '#0284c7', borderColor: colors.cyan },
  jobPillTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  column: {
    width: 248,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 12,
    borderBottomWidth: 2,
    backgroundColor: colors.card,
  },
  colDot: { width: 9, height: 9, borderRadius: 4.5 },
  colTitle: { flex: 1, color: colors.white, fontSize: 13.5, fontWeight: '800' },
  colCount: { fontSize: 12.5, fontWeight: '900' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 8,
  },
  candName: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  candRole: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  cardActions: { flexDirection: 'row', gap: 6 },
  moveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: colors.brand,
  },
  moveTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.78)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  stageOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 8,
  },
});
