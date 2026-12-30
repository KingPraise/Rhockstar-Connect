import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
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
  deleteJobListing,
  fetchAllAdsAdmin,
  fetchAllReportsAdmin,
  fetchAllUsers,
  fetchJobs,
  reviewAdAdmin,
  toggleBanUserAdmin,
  updateReportStatusAdmin,
  type AdminReportItem,
  type Advertisement,
  type JobListing,
} from '../src/lib/services';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { colors } from '../src/theme/colors';

type AdminTab = 'overview' | 'users' | 'reports' | 'ads' | 'jobs' | 'referrals';

export default function AdminDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [search, setSearch] = useState('');

  const loadAll = async () => {
    const [u, r, a, j] = await Promise.all([
      fetchAllUsers(),
      fetchAllReportsAdmin(),
      fetchAllAdsAdmin(),
      fetchJobs(),
    ]);
    setUsers(u);
    setReports(r);
    setAds(a);
    setJobs(j);
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      void loadAll();
    }
  }, [profile?.role]);

  if (profile?.role !== 'admin') {
    return (
      <View style={[styles.root, styles.center]}>
        <Ionicons name="shield-outline" size={48} color={colors.rose} />
        <Text style={{ color: colors.white, fontSize: 18, fontWeight: '800', marginTop: 10 }}>
          Admin Access Required
        </Text>
        <Pressable onPress={() => router.back()} style={styles.backPill}>
          <Text style={{ color: colors.white, fontWeight: '700' }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const pendingReports = reports.filter((r) => (r.status || 'pending') === 'pending').length;
  const activeAds = ads.filter((a) => a.status === 'active').length;
  const paidSubs = users.filter((u) => u.subscriptionTier === 'pro' || u.subscriptionTier === 'elite').length;

  const filteredUsers = users.filter((u) =>
    !search.trim() || `${u.fullName} ${u.username} ${u.email}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const topReferrers = [...users]
    .filter((u) => Number(u.referralCount || 0) > 0)
    .sort((a, b) => Number(b.referralCount || 0) - Number(a.referralCount || 0));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Admin Dashboard</Text>
        <Pressable onPress={() => void loadAll()} style={{ padding: 4 }}>
          <Ionicons name="refresh" size={20} color={colors.brandBright} />
        </Pressable>
      </View>

      <View style={styles.tabsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 12, paddingVertical: 8 }}>
          {(['overview', 'users', 'reports', 'ads', 'jobs', 'referrals'] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable key={t} style={[styles.tabChip, active && styles.tabActive]} onPress={() => setTab(t)}>
                <Text style={[styles.tabTxt, active && { color: colors.white }]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                  {t === 'reports' && pendingReports > 0 ? ` (${pendingReports})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {tab === 'overview' && (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.grid}>
            {[
              { label: 'Total Users', val: users.length, color: colors.cyan, icon: 'people' as const },
              { label: 'Pro / Elite', val: paidSubs, color: colors.amber, icon: 'star' as const },
              { label: 'Pending Reports', val: pendingReports, color: colors.rose, icon: 'warning' as const },
              { label: 'Active Ads', val: activeAds, color: colors.emerald, icon: 'megaphone' as const },
              { label: 'Total Jobs', val: jobs.length, color: colors.brandBright, icon: 'briefcase' as const },
              { label: 'Referrers', val: topReferrers.length, color: '#34d399', icon: 'gift' as const },
            ].map((s) => (
              <View key={s.label} style={styles.statCard}>
                <Ionicons name={s.icon} size={20} color={s.color} />
                <Text style={styles.statVal}>{s.val}</Text>
                <Text style={styles.statLbl}>{s.label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {tab === 'users' && (
        <FlatList
          data={filteredUsers}
          keyExtractor={(u) => u.uid}
          ListHeaderComponent={
            <TextInput
              style={styles.searchInput}
              placeholder="Search users by name, @username or email..."
              placeholderTextColor={colors.textDim}
              value={search}
              onChangeText={setSearch}
            />
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Avatar uri={item.avatar} name={item.fullName} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.fullName}</Text>
                <Text style={styles.cardSub}>
                  @{item.username} • {item.subscriptionTier || 'free'} {item.isBanned ? '• BANNED' : ''}
                </Text>
              </View>
              {item.role !== 'admin' && (
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: item.isBanned ? colors.emeraldSoft : colors.roseSoft }]}
                  onPress={async () => {
                    await toggleBanUserAdmin(item.uid, !item.isBanned);
                    setUsers((prev) => prev.map((u) => (u.uid === item.uid ? { ...u, isBanned: !u.isBanned } : u)));
                  }}
                >
                  <Text style={{ color: item.isBanned ? colors.emerald : colors.rose, fontSize: 11.5, fontWeight: '800' }}>
                    {item.isBanned ? 'Unban' : 'Ban'}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        />
      )}

      {tab === 'reports' && (
        <FlatList
          data={reports}
          keyExtractor={(r) => r.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => (
            <View style={styles.reportCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.cardTitle}>{item.targetType.toUpperCase()}</Text>
                <Text style={{ color: item.status === 'resolved' ? colors.emerald : colors.amber, fontSize: 11, fontWeight: '800' }}>
                  {(item.status || 'pending').toUpperCase()}
                </Text>
              </View>
              <Text style={styles.cardSub}>Reason: {item.reason}</Text>
              {Boolean(item.details) && <Text style={styles.cardSub}>{item.details}</Text>}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                  onPress={async () => {
                    await updateReportStatusAdmin(item.id, 'resolved');
                    setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'resolved' } : x)));
                  }}
                >
                  <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '800' }}>Resolve</Text>
                </Pressable>
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: colors.input }]}
                  onPress={async () => {
                    await updateReportStatusAdmin(item.id, 'dismissed');
                    setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'dismissed' } : x)));
                  }}
                >
                  <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '800' }}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No reports found.</Text>}
        />
      )}

      {tab === 'ads' && (
        <FlatList
          data={ads}
          keyExtractor={(a) => a.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => (
            <View style={styles.reportCard}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSub}>
                {item.companyName} • Status: {item.status.toUpperCase()} • ₦{Number(item.price || 15000).toLocaleString()}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                {item.status === 'pending' && (
                  <>
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                      onPress={async () => {
                        await reviewAdAdmin(item.id, 'approved', item.price || 15000);
                        setAds((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'approved' } : x)));
                      }}
                    >
                      <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '800' }}>Approve</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                      onPress={async () => {
                        await reviewAdAdmin(item.id, 'rejected', undefined, 'Did not meet advert guidelines');
                        setAds((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'rejected' } : x)));
                      }}
                    >
                      <Text style={{ color: colors.rose, fontSize: 11.5, fontWeight: '800' }}>Reject</Text>
                    </Pressable>
                  </>
                )}
                {item.status === 'active' && (
                  <Pressable
                    style={[styles.actionBtn, { backgroundColor: colors.amberSoft }]}
                    onPress={async () => {
                      await reviewAdAdmin(item.id, 'paused');
                      setAds((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'paused' } : x)));
                    }}
                  >
                    <Text style={{ color: colors.amber, fontSize: 11.5, fontWeight: '800' }}>Pause</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No sponsored ads yet.</Text>}
        />
      )}

      {tab === 'jobs' && (
        <FlatList
          data={jobs}
          keyExtractor={(j) => j.id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub}>{item.company} • {item.location}</Text>
              </View>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                onPress={() =>
                  Alert.alert('Delete Job?', 'Remove this listing?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        await deleteJobListing(item.id);
                        setJobs((p) => p.filter((x) => x.id !== item.id));
                      },
                    },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={16} color={colors.rose} />
              </Pressable>
            </View>
          )}
        />
      )}

      {tab === 'referrals' && (
        <FlatList
          data={topReferrers}
          keyExtractor={(u) => u.uid}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item, index }) => (
            <View style={styles.card}>
              <Text style={{ color: colors.amber, fontWeight: '900', width: 24 }}>#{index + 1}</Text>
              <Avatar uri={item.avatar} name={item.fullName} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.fullName}</Text>
                <Text style={styles.cardSub}>@{item.username}</Text>
              </View>
              <Text style={{ color: colors.emerald, fontWeight: '900', fontSize: 15 }}>
                {item.referralCount || 0} refs
              </Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No referrals recorded yet.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  backPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.brand },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '900' },
  tabsBar: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabChip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  tabTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  scroll: { padding: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48.3%', backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 5 },
  statVal: { color: colors.white, fontSize: 24, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 9 },
  searchInput: { backgroundColor: colors.input, borderRadius: 12, padding: 11, color: colors.white, borderWidth: 1, borderColor: colors.border, marginBottom: 6, fontSize: 13.5 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  reportCard: { backgroundColor: colors.card, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: colors.border, gap: 5 },
  cardTitle: { color: colors.white, fontSize: 14, fontWeight: '800' },
  cardSub: { color: colors.textMuted, fontSize: 12 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: 40, fontSize: 13.5 },
});
