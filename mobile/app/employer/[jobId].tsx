import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  fetchApplicationsForJob,
  getOrCreateChat,
  updateApplicationStatus,
  type JobApplication,
} from '../../src/lib/services';
import { timeAgo } from '../../src/lib/age';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { colors } from '../../src/theme/colors';

const STAGES: { key: string; label: string; color: string }[] = [
  { key: 'all', label: 'All', color: colors.brandBright },
  { key: 'pending', label: 'Applied', color: '#94a3b8' },
  { key: 'screening', label: 'Screening', color: '#818cf8' },
  { key: 'reviewed', label: 'Review', color: '#38bdf8' },
  { key: 'interviewing', label: 'Interview', color: '#f59e0b' },
  { key: 'accepted', label: 'Offered', color: '#10b981' },
  { key: 'hired', label: 'Hired', color: '#06b6d4' },
  { key: 'rejected', label: 'Rejected', color: '#f43f5e' },
];

export default function JobApplicantsScreen() {
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [movingApp, setMovingApp] = useState<JobApplication | null>(null);

  const load = async () => {
    if (!jobId) return;
    setLoading(true);
    const list = await fetchApplicationsForJob(
      jobId,
      profile?.role === 'admin' ? undefined : profile?.uid
    );
    setApps(list);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [jobId]);

  const changeStage = (app: JobApplication) => {
    setMovingApp(app);
  };

  const applyStage = async (app: JobApplication, nextStage: string) => {
    setMovingApp(null);
    void Haptics.selectionAsync();
    const prev = apps;
    setApps((curr) => curr.map((a) => (a.id === app.id ? { ...a, status: nextStage } : a)));
    try {
      await updateApplicationStatus(app.id, nextStage, {
        applicantId: app.applicantId,
        jobTitle: app.jobTitle || title,
        company: app.company,
        jobId: app.jobId,
      });
    } catch {
      setApps(prev);
      Alert.alert('Update Failed', 'Could not update candidate status.');
    }
  };

  const handleMessage = async (app: JobApplication) => {
    if (!profile?.uid) return;
    const thread = await getOrCreateChat(profile.uid, app.applicantId);
    router.push(`/chat/${thread.id}`);
  };

  const visible = filter === 'all' ? apps : apps.filter((a) => a.status === filter);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title || 'Applicants & ATS'}
          </Text>
          <Text style={styles.sub}>{apps.length} total applicants</Text>
        </View>
      </View>

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {STAGES.map((s) => {
            const count = s.key === 'all' ? apps.length : apps.filter((a) => a.status === s.key).length;
            const active = filter === s.key;
            return (
              <Pressable
                key={s.key}
                style={[styles.chip, active && { backgroundColor: `${s.color}2e`, borderColor: s.color }]}
                onPress={() => setFilter(s.key)}
              >
                <Text style={[styles.chipText, active && { color: colors.white }]}>
                  {s.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(a) => a.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        renderItem={({ item }) => {
          const stage = STAGES.find((s) => s.key === item.status) || STAGES[1];
          return (
            <View style={styles.card}>
              <Pressable
                style={styles.topRow}
                onPress={() => router.push(`/user/${item.applicantId}`)}
              >
                <Avatar uri={item.applicantAvatar} name={item.applicantName} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.applicantName}</Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.applicantTitle || 'Candidate'} • {timeAgo(item.appliedAt)}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: `${stage.color}28`, borderColor: stage.color }]}>
                  <Text style={[styles.badgeText, { color: stage.color }]}>{stage.label}</Text>
                </View>
              </Pressable>

              {Boolean(item.coverLetter?.trim()) && (
                <Text style={styles.coverLetter} numberOfLines={4}>
                  {item.coverLetter}
                </Text>
              )}

              <View style={styles.actions}>
                <Pressable style={styles.btnPrimary} onPress={() => changeStage(item)}>
                  <Ionicons name="swap-horizontal" size={14} color={colors.white} />
                  <Text style={styles.btnText}>Move Stage</Text>
                </Pressable>
                <Pressable style={styles.btnSecondary} onPress={() => void handleMessage(item)}>
                  <Ionicons name="chatbubble-outline" size={14} color={colors.cyan} />
                  <Text style={[styles.btnText, { color: colors.cyan }]}>Message</Text>
                </Pressable>
                {Boolean(item.resumeUrl) && (
                  <Pressable
                    style={styles.btnSecondary}
                    onPress={() => void Linking.openURL(item.resumeUrl!)}
                  >
                    <Ionicons name="document-text-outline" size={14} color={colors.emerald} />
                    <Text style={[styles.btnText, { color: colors.emerald }]}>CV</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={42} color={colors.textDim} />
            <Text style={styles.emptyTitle}>
              {loading ? 'Loading candidates...' : 'No applicants in this stage'}
            </Text>
          </View>
        }
      />

      <Modal
        visible={Boolean(movingApp)}
        transparent
        animationType="slide"
        onRequestClose={() => setMovingApp(null)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.78)', justifyContent: 'flex-end' }}
          onPress={() => setMovingApp(null)}
        >
          <Pressable
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 18,
              paddingBottom: insets.bottom + 20,
              gap: 6,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={{ color: colors.white, fontSize: 16.5, fontWeight: '900', marginBottom: 6 }}>
              Move {movingApp?.applicantName} to Stage
            </Text>
            {STAGES.filter((s) => s.key !== 'all').map((s) => (
              <Pressable
                key={s.key}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 }}
                onPress={() => movingApp && void applyStage(movingApp, s.key)}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
                <Text style={{ flex: 1, color: colors.white, fontSize: 14.5, fontWeight: '700' }}>
                  {s.label}
                </Text>
                {movingApp?.status === s.key && (
                  <Ionicons name="checkmark-circle" size={18} color={s.color} />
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
  backBtn: { padding: 4 },
  title: { color: colors.white, fontSize: 16.5, fontWeight: '800' },
  sub: { color: colors.textMuted, fontSize: 11.5 },
  filterBar: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterRow: { paddingHorizontal: 12, paddingVertical: 9, gap: 7 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  list: { padding: 14, gap: 10 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  coverLetter: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    backgroundColor: colors.input,
    padding: 10,
    borderRadius: 10,
  },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.brand,
  },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { color: colors.textMuted, fontSize: 14 },
});
