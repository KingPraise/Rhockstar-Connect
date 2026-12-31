import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, db } from '../src/lib/firebase';
import {
  createJobListing,
  deleteJobListing,
  deletePostById,
  fetchAllAdsAdmin,
  fetchAllJobsAdmin,
  fetchAllReportsAdmin,
  fetchAllUsersAdmin,
  parseSmartJobListings,
  reviewAdAdmin,
  toggleBanUserAdmin,
  updateReportStatusAdmin,
  updateUserProfile,
  updateUserSubscriptionAdmin,
  type AdminReportItem,
  type Advertisement,
  type JobListing,
} from '../src/lib/services';
import {
  fetchAdminTraction,
  fetchOrphanUsersAdmin,
  hardDeleteUserAdmin,
  healOrphanUsersAdmin,
  purgeOrphanUsersAdmin,
  resetAdminReferrals,
  uploadMediaToCloudinary,
} from '../src/lib/api';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { colors } from '../src/theme/colors';

type AdminTab =
  | 'overview'
  | 'traction'
  | 'users'
  | 'subscriptions'
  | 'reports'
  | 'ads'
  | 'jobs'
  | 'referrals'
  | 'settings'
  | 'profile';

interface TractionSnapshot {
  generatedAt?: string;
  growth?: { totalUsers: number; newUsers7d: number; newUsers30d: number; referralSignups: number };
  engagement?: {
    dau: number;
    wau: number;
    mau: number;
    stickinessPct: number;
    totalPosts: number;
    posts7d: number;
    communities: number;
    acceptedConnections: number;
    mutualMatches: number;
    jobs: number;
    jobApplications: number;
  };
  commercial?: { paidSubscribers: number; paidAds: number; estimatedMRRUSD: number; paidConversionPct: number };
}

interface FlaggedContentItem {
  id: string;
  content?: string;
  reason?: string;
  authorId?: string;
  source?: string;
  status?: string;
  createdAt?: unknown;
}

interface ReferralEventItem {
  id: string;
  referrerId?: string;
  referrerUsername?: string;
  referredUserId?: string;
  referredName?: string;
  createdAt?: unknown;
}

interface GlobalSettings {
  maintenanceMode: boolean;
  announcementBanner: string;
  allowRegistrations: boolean;
  referralMultiplier: number;
  featuredSpotlightPrice: number;
}

export default function AdminDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [flagged, setFlagged] = useState<FlaggedContentItem[]>([]);
  const [referralEvents, setReferralEvents] = useState<ReferralEventItem[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [traction, setTraction] = useState<TractionSnapshot | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Filters
  const [userFilter, setUserFilter] = useState<'all' | 'referrers' | 'admins' | 'premium' | 'banned'>('all');
  const [subFilter, setSubFilter] = useState<'all' | 'paid' | 'giveaway'>('all');
  const [reportFilter, setReportFilter] = useState<'all' | 'pending' | 'resolved' | 'dismissed' | 'flagged'>('pending');
  const [adFilter, setAdFilter] = useState<'all' | 'pending' | 'approved' | 'active' | 'paused' | 'rejected'>('all');
  const [refSearch, setRefSearch] = useState('');

  // Inspector & Modals
  const [inspectUser, setInspectUser] = useState<UserProfile | null>(null);
  const [grantUser, setGrantUser] = useState<UserProfile | null>(null);
  const [grantTier, setGrantTier] = useState<'free' | 'pro' | 'elite'>('pro');
  const [grantDays, setGrantDays] = useState('30');
  const [rejectAd, setRejectAd] = useState<Advertisement | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Curated Job + Smart Import Modal
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [jobLocation, setJobLocation] = useState('Remote');
  const [jobSalary, setJobSalary] = useState('');
  const [jobApplyUrl, setJobApplyUrl] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [smartImportOpen, setSmartImportOpen] = useState(false);
  const [smartImportText, setSmartImportText] = useState('');
  const [importingJobs, setImportingJobs] = useState(false);

  // Platform Settings
  const [settings, setSettings] = useState<GlobalSettings>({
    maintenanceMode: false,
    announcementBanner: '',
    allowRegistrations: true,
    referralMultiplier: 1,
    featuredSpotlightPrice: 15000,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin Profile Edit
  const [adminName, setAdminName] = useState(profile?.fullName || '');
  const [adminHeadline, setAdminHeadline] = useState(profile?.headline || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [u, r, a, j] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchAllReportsAdmin(),
        fetchAllAdsAdmin(),
        fetchAllJobsAdmin(),
      ]);
      const liveRefByUid = new Map<string, number>();
      const liveRefByCode = new Map<string, number>();
      u.forEach((usr) => {
        const rb = (usr as { referredBy?: string }).referredBy;
        const rc = (usr as { referralCodeUsed?: string }).referralCodeUsed?.toLowerCase();
        if (rb) liveRefByUid.set(rb, (liveRefByUid.get(rb) || 0) + 1);
        if (rc) liveRefByCode.set(rc, (liveRefByCode.get(rc) || 0) + 1);
      });
      const enriched = u.map((usr) => {
        const live = Math.max(
          Number(usr.referralCount || 0),
          liveRefByUid.get(usr.uid) || 0,
          usr.username ? liveRefByCode.get(usr.username.toLowerCase()) || 0 : 0
        );
        return live !== usr.referralCount ? { ...usr, referralCount: live } : usr;
      });
      setUsers(enriched);
      setReports(r);
      setAds(a);
      setJobs(j);

      void fetchAdminTraction().then(setTraction).catch(() => {});

      void getDocs(query(collection(db, 'flagged_content'), orderBy('createdAt', 'desc'), limit(60)))
        .then((snap) => setFlagged(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FlaggedContentItem)))
        .catch(() => {});

      void getDocs(query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(60)))
        .then((snap) => setReferralEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ReferralEventItem)))
        .catch(() => {});

      void getDoc(doc(db, 'settings', 'global'))
        .then((snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setSettings({
              maintenanceMode: Boolean(d.maintenanceMode),
              announcementBanner: String(d.announcementBanner || ''),
              allowRegistrations: d.allowRegistrations !== false,
              referralMultiplier: Number(d.referralMultiplier || 1),
              featuredSpotlightPrice: Number(d.featuredSpotlightPrice || 15000),
            });
          }
        })
        .catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      setAdminName(profile.fullName || '');
      setAdminHeadline(profile.headline || '');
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
  const proUsers = users.filter((u) => u.subscriptionTier === 'pro');
  const eliteUsers = users.filter((u) => u.subscriptionTier === 'elite');
  const paidSubs = proUsers.length + eliteUsers.length;
  const estMonthlyNgn = proUsers.length * 4500 + eliteUsers.length * 12000;

  const q = search.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    if (q && !`${u.fullName} ${u.username} ${u.email}`.toLowerCase().includes(q)) return false;
    if (userFilter === 'referrers') return Number(u.referralCount || 0) > 0;
    if (userFilter === 'admins') return u.role === 'admin';
    if (userFilter === 'premium') return u.subscriptionTier === 'pro' || u.subscriptionTier === 'elite';
    if (userFilter === 'banned') return Boolean(u.isBanned);
    return true;
  });

  const filteredSubs = users.filter((u) => {
    if (q && !`${u.fullName} ${u.username} ${u.email}`.toLowerCase().includes(q)) return false;
    const isPrem = u.subscriptionTier === 'pro' || u.subscriptionTier === 'elite';
    const src = String((u as { subscriptionSource?: string }).subscriptionSource || '').toLowerCase();
    const isGiveaway = src.includes('referral') || src.includes('admin') || src.includes('giveaway');
    if (subFilter === 'paid') return isPrem && !isGiveaway;
    if (subFilter === 'giveaway') return isPrem && isGiveaway;
    return true;
  });

  const filteredReports = reports.filter((r) => {
    const st = (r.status || 'pending').toLowerCase();
    if (reportFilter === 'all') return true;
    return st === reportFilter;
  });

  const filteredAds = ads.filter((a) => (adFilter === 'all' ? true : a.status === adFilter));

  const topReferrers = [...users]
    .filter((u) => Number(u.referralCount || 0) > 0)
    .sort((a, b) => Number(b.referralCount || 0) - Number(a.referralCount || 0));

  const totalReferralSignups = topReferrers.reduce((sum, u) => sum + Number(u.referralCount || 0), 0);

  const shareTraction = async () => {
    if (!traction?.growth || !traction.engagement || !traction.commercial) return;
    const msg = [
      `Rhockstar Connect — Live Traction Snapshot`,
      `• Users: ${traction.growth.totalUsers} (+${traction.growth.newUsers7d} 7d / +${traction.growth.newUsers30d} 30d / ${traction.growth.referralSignups} referrals)`,
      `• Engagement: DAU ${traction.engagement.dau} | WAU ${traction.engagement.wau} | MAU ${traction.engagement.mau} (${traction.engagement.stickinessPct}% stickiness)`,
      `• Activity: ${traction.engagement.totalPosts} posts | ${traction.engagement.communities} communities | ${traction.engagement.acceptedConnections} connections | ${traction.engagement.mutualMatches} matches | ${traction.engagement.jobs} jobs`,
      `• Commercial: ${traction.commercial.paidSubscribers} paid subs (${traction.commercial.paidConversionPct}%) | ${traction.commercial.paidAds} paid ads | ~$${traction.commercial.estimatedMRRUSD} MRR`,
    ].join('\n');
    await Share.share({ message: msg }).catch(() => {});
  };

  const handleScanOrphans = async () => {
    try {
      const res = await fetchOrphanUsersAdmin();
      const orphanList: Array<{ uid: string; email?: string }> = res?.orphans || [];
      const count = orphanList.length || res?.orphanedCount || 0;
      if (count === 0) {
        Alert.alert('Clean Database', 'No orphaned Auth accounts found.');
        return;
      }
      const uids = orphanList.map((o) => o.uid).filter(Boolean);
      Alert.alert(
        'Orphan Accounts Found',
        `Found ${count} orphaned Auth account(s) without Firestore profiles. Heal (create missing profiles) or Purge them?`,
        [
          {
            text: 'Heal Profiles',
            onPress: async () => {
              await healOrphanUsersAdmin(uids);
              Alert.alert('Healed', 'Reconstructed Firestore profiles for orphaned accounts.');
              void loadAll();
            },
          },
          {
            text: 'Purge Auth',
            style: 'destructive',
            onPress: async () => {
              await purgeOrphanUsersAdmin(uids);
              Alert.alert('Purged', 'Orphaned Auth accounts removed.');
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } catch (err) {
      Alert.alert('Scan Error', (err as Error).message || 'Could not check orphan accounts.');
    }
  };

  const handleGrantSubscription = async () => {
    if (!grantUser) return;
    const days = Math.max(1, parseInt(grantDays, 10) || 30);
    const expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
    try {
      await updateUserSubscriptionAdmin(grantUser.uid, grantTier);
      if (grantTier !== 'free') {
        await updateDoc(doc(db, 'users', grantUser.uid), {
          subscriptionExpiresAt: expiresAt,
          subscriptionSource: 'admin_grant',
          updatedAt: serverTimestamp(),
        });
      }
      setUsers((prev) =>
        prev.map((x) =>
          x.uid === grantUser.uid
            ? {
                ...x,
                subscriptionTier: grantTier,
                subscriptionStatus: grantTier === 'free' ? 'inactive' : 'active',
                ...(grantTier !== 'free' ? { subscriptionExpiresAt: expiresAt } : {}),
              }
            : x
        )
      );
      setGrantUser(null);
      Alert.alert('Updated', `${grantUser.fullName} set to ${grantTier.toUpperCase()}${grantTier !== 'free' ? ` for ${days} days` : ''}.`);
    } catch (err) {
      Alert.alert('Error', (err as Error).message || 'Could not update subscription.');
    }
  };

  const handleGrantReferralBonus = async (u: UserProfile) => {
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    await updateDoc(doc(db, 'users', u.uid), {
      subscriptionTier: u.subscriptionTier === 'elite' ? 'elite' : 'pro',
      subscriptionStatus: 'active',
      subscriptionExpiresAt: expiresAt,
      subscriptionSource: 'referral_bonus',
      updatedAt: serverTimestamp(),
    });
    setUsers((prev) =>
      prev.map((x) => (x.uid === u.uid ? { ...x, subscriptionTier: x.subscriptionTier === 'elite' ? 'elite' : 'pro', subscriptionStatus: 'active' } : x))
    );
    Alert.alert('Bonus Granted', `${u.fullName} received +7 Days Pro!`);
  };

  const handleToggleAdminRole = async (u: UserProfile) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    await updateDoc(doc(db, 'users', u.uid), { role: nextRole, updatedAt: serverTimestamp() });
    setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, role: nextRole } : x)));
    setInspectUser((cur) => (cur && cur.uid === u.uid ? { ...cur, role: nextRole } : cur));
    Alert.alert('Role Updated', `${u.fullName} is now ${nextRole.toUpperCase()}.`);
  };

  const handleDeleteReportedContent = async (item: AdminReportItem) => {
    try {
      if (item.targetType === 'post' && item.targetId) {
        await deletePostById(item.targetId);
      } else if (item.targetType === 'job' && item.targetId) {
        await deleteJobListing(item.targetId);
      } else if (item.targetType === 'community' && item.targetId) {
        await deleteDoc(doc(db, 'communities', item.targetId));
      }
      await updateReportStatusAdmin(item.id, 'resolved');
      setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'resolved' } : x)));
      Alert.alert('Content Removed', 'Reported content deleted and report marked resolved.');
    } catch (err) {
      Alert.alert('Delete Error', (err as Error).message || 'Could not remove target content.');
    }
  };

  const handleReviewAdWithMail = async (
    ad: Advertisement,
    status: 'approved' | 'rejected' | 'paused' | 'active',
    reason?: string
  ) => {
    await reviewAdAdmin(ad.id, status, ad.price || 15000, reason);
    setAds((p) => p.map((x) => (x.id === ad.id ? { ...x, status } : x)));
    if (status === 'approved' || status === 'rejected') {
      const owner = users.find((u) => u.uid === ad.companyId);
      const recipientEmail = ad.companyEmail || owner?.email;
      if (recipientEmail) {
        void addDoc(collection(db, 'mail'), {
          to: recipientEmail,
          message: {
            subject:
              status === 'approved'
                ? `Your Rhockstar Connect Ad "${ad.title}" was Approved!`
                : `Update on your Rhockstar Connect Ad "${ad.title}"`,
            text:
              status === 'approved'
                ? `Good news! Your sponsored campaign "${ad.title}" has been approved by our team.`
                : `Your sponsored campaign "${ad.title}" was not approved. Reason: ${reason || 'Did not meet advert guidelines.'}`,
          },
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  };

  const handleCreateCuratedJob = async () => {
    if (!jobTitle.trim() || !jobCompany.trim() || !profile) {
      Alert.alert('Required', 'Please enter a job title and company name.');
      return;
    }
    try {
      const descWithLink = jobApplyUrl.trim()
        ? `${jobDesc.trim() || `${jobTitle.trim()} at ${jobCompany.trim()}.`}\n\nApply externally: ${jobApplyUrl.trim()}`
        : jobDesc.trim() || `${jobTitle.trim()} at ${jobCompany.trim()}.`;
      await createJobListing(
        {
          title: jobTitle.trim(),
          company: jobCompany.trim(),
          location: jobLocation.trim() || 'Remote',
          salary: jobSalary.trim() || 'Competitive',
          description: descWithLink,
          type: 'Full-time',
        },
        profile.uid
      );
      setJobModalOpen(false);
      setJobTitle('');
      setJobCompany('');
      setJobSalary('');
      setJobApplyUrl('');
      setJobDesc('');
      void loadAll();
      Alert.alert('Posted', 'Curated job published to the Jobs board.');
    } catch (err) {
      Alert.alert('Error', (err as Error).message || 'Could not post job.');
    }
  };

  const handleSmartImportJobs = async () => {
    if (!profile || !smartImportText.trim() || importingJobs) return;
    const parsed = parseSmartJobListings(smartImportText, 'Featured Employer');
    if (parsed.length === 0) {
      Alert.alert('No Jobs Detected', 'Paste one or more job listings with titles and descriptions.');
      return;
    }
    setImportingJobs(true);
    try {
      for (const draft of parsed) {
        await createJobListing(
          {
            title: draft.title,
            company: draft.company || 'Featured Employer',
            location: draft.location,
            salary: draft.salary,
            type: draft.type,
            description: draft.description,
          },
          profile.uid
        );
      }
      setSmartImportOpen(false);
      setSmartImportText('');
      void loadAll();
      Alert.alert('Imported', `Successfully published ${parsed.length} job listing(s).`);
    } catch (err) {
      Alert.alert('Import Error', (err as Error).message || 'Could not import jobs.');
    } finally {
      setImportingJobs(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await setDoc(
        doc(db, 'settings', 'global'),
        {
          ...settings,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      Alert.alert('Saved', 'Global platform settings updated live.');
    } catch (err) {
      Alert.alert('Error', (err as Error).message || 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePickAdminAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled && res.assets[0]?.uri) {
      setSavingProfile(true);
      try {
        const avatarUrl = await uploadMediaToCloudinary(res.assets[0].uri, 'avatars', 'image');
        await updateUserProfile(profile.uid, { avatar: avatarUrl }, profile);
        setProfile({ ...profile, avatar: avatarUrl });
        Alert.alert('Updated', 'Admin avatar updated.');
      } catch (err) {
        Alert.alert('Upload Failed', (err as Error).message);
      } finally {
        setSavingProfile(false);
      }
    }
  };

  const handleSaveAdminProfile = async () => {
    setSavingProfile(true);
    try {
      await updateUserProfile(
        profile.uid,
        { fullName: adminName.trim() || profile.fullName, headline: adminHeadline.trim() },
        profile
      );
      setProfile({ ...profile, fullName: adminName.trim() || profile.fullName, headline: adminHeadline.trim() });
      Alert.alert('Saved', 'Admin profile updated across collections.');
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Admin Dashboard</Text>
        <Pressable onPress={() => void loadAll()} style={{ padding: 4 }} disabled={loading}>
          <Ionicons name="refresh" size={20} color={loading ? colors.textMuted : colors.brandBright} />
        </Pressable>
      </View>

      <View style={styles.tabsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 12, paddingVertical: 8 }}>
          {(
            ['overview', 'traction', 'users', 'subscriptions', 'reports', 'ads', 'jobs', 'referrals', 'settings', 'profile'] as const
          ).map((t) => {
            const active = tab === t;
            return (
              <Pressable key={t} style={[styles.tabChip, active && styles.tabActive]} onPress={() => setTab(t)}>
                <Text style={[styles.tabTxt, active && { color: colors.white }]}>
                  {t === 'subscriptions' ? 'Subs' : t.charAt(0).toUpperCase() + t.slice(1)}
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

      {tab === 'traction' && (
        <ScrollView contentContainerStyle={[styles.scroll, { gap: 10, paddingBottom: insets.bottom + 24 }]}>
          {traction?.growth && traction.engagement && traction.commercial ? (
            <>
              <View style={styles.reportCard}>
                <Text style={styles.cardTitle}>Growth Metrics</Text>
                <Text style={styles.cardSub}>
                  Total: {traction.growth.totalUsers} • +7d: {traction.growth.newUsers7d} • +30d: {traction.growth.newUsers30d} • Referrals: {traction.growth.referralSignups}
                </Text>
              </View>
              <View style={styles.reportCard}>
                <Text style={styles.cardTitle}>Engagement & Stickiness</Text>
                <Text style={styles.cardSub}>
                  DAU: {traction.engagement.dau} | WAU: {traction.engagement.wau} | MAU: {traction.engagement.mau} ({traction.engagement.stickinessPct}%)
                </Text>
                <Text style={styles.cardSub}>
                  Posts: {traction.engagement.totalPosts} ({traction.engagement.posts7d} 7d) • Communities: {traction.engagement.communities} • Matches: {traction.engagement.mutualMatches}
                </Text>
              </View>
              <View style={styles.reportCard}>
                <Text style={styles.cardTitle}>Commercial</Text>
                <Text style={styles.cardSub}>
                  Paid Subs: {traction.commercial.paidSubscribers} ({traction.commercial.paidConversionPct}%) • Paid Ads: {traction.commercial.paidAds} • Est. MRR: ${traction.commercial.estimatedMRRUSD}
                </Text>
              </View>
              <Pressable style={styles.shareBtn} onPress={() => void shareTraction()}>
                <Ionicons name="share-social-outline" size={18} color={colors.white} />
                <Text style={{ color: colors.white, fontWeight: '800', fontSize: 14 }}>Share Investor Report</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.empty}>Loading live traction snapshot...</Text>
          )}
        </ScrollView>
      )}

      {tab === 'users' && (
        <FlatList
          data={filteredUsers}
          keyExtractor={(u) => u.uid}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 6 }}>
              <TextInput
                style={styles.searchInput}
                placeholder="Search users by name, @username or email..."
                placeholderTextColor={colors.textDim}
                value={search}
                onChangeText={setSearch}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {(
                  [
                    ['all', 'All'],
                    ['referrers', 'Top Referrers'],
                    ['admins', 'Admins'],
                    ['premium', 'Premium'],
                    ['banned', 'Banned'],
                  ] as const
                ).map(([key, label]) => (
                  <Pressable
                    key={key}
                    style={[styles.filterPill, userFilter === key && styles.filterPillActive]}
                    onPress={() => setUserFilter(key)}
                  >
                    <Text style={[styles.filterTxt, userFilter === key && { color: colors.white }]}>{label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable style={styles.orphanBtn} onPress={() => void handleScanOrphans()}>
                <Ionicons name="construct-outline" size={15} color={colors.amber} />
                <Text style={{ color: colors.amber, fontSize: 12, fontWeight: '800' }}>Scan & Heal / Purge Orphan Accounts</Text>
              </Pressable>
            </View>
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => setInspectUser(item)}>
              <Avatar uri={item.avatar} name={item.fullName} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {item.fullName} {item.role === 'admin' ? '🛡️' : ''}
                </Text>
                <Text style={styles.cardSub}>
                  @{item.username} • {item.subscriptionTier || 'free'} • {item.referralCount || 0} refs{item.isBanned ? ' • BANNED' : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          )}
        />
      )}

      {tab === 'subscriptions' && (
        <FlatList
          data={filteredSubs}
          keyExtractor={(u) => u.uid}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 6 }}>
              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{paidSubs}</Text>
                  <Text style={styles.kpiLbl}>Active Pro/Elite</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>₦{estMonthlyNgn.toLocaleString()}</Text>
                  <Text style={styles.kpiLbl}>Est. Monthly Rev</Text>
                </View>
              </View>
              <TextInput
                style={styles.searchInput}
                placeholder="Search user to grant custom days / tier..."
                placeholderTextColor={colors.textDim}
                value={search}
                onChangeText={setSearch}
              />
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(
                  [
                    ['all', 'All'],
                    ['paid', 'Paid'],
                    ['giveaway', 'Giveaway & Referral'],
                  ] as const
                ).map(([k, lbl]) => (
                  <Pressable
                    key={k}
                    style={[styles.filterPill, subFilter === k && styles.filterPillActive]}
                    onPress={() => setSubFilter(k)}
                  >
                    <Text style={[styles.filterTxt, subFilter === k && { color: colors.white }]}>{lbl}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item }) => {
            const exp = (item as { subscriptionExpiresAt?: string }).subscriptionExpiresAt;
            return (
              <Pressable
                style={styles.card}
                onPress={() => {
                  setGrantUser(item);
                  setGrantTier(item.subscriptionTier === 'elite' ? 'elite' : 'pro');
                  setGrantDays('30');
                }}
              >
                <Avatar uri={item.avatar} name={item.fullName} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.fullName}</Text>
                  <Text style={styles.cardSub}>
                    @{item.username}{exp ? ` • Exp: ${new Date(exp).toLocaleDateString()}` : ''}
                  </Text>
                </View>
                <View style={[styles.actionBtn, { backgroundColor: colors.brandSoft }]}>
                  <Text style={{ color: colors.brandBright, fontSize: 11.5, fontWeight: '800' }}>
                    {(item.subscriptionTier || 'free').toUpperCase()}
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {tab === 'reports' && (
        <View style={{ flex: 1 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 }}
            style={{ flexGrow: 0 }}
          >
            {(
              [
                ['pending', `Pending (${pendingReports})`],
                ['all', 'All'],
                ['resolved', 'Resolved'],
                ['dismissed', 'Dismissed'],
                ['flagged', `Auto-Flagged (${flagged.length})`],
              ] as const
            ).map(([k, lbl]) => (
              <Pressable
                key={k}
                style={[styles.filterPill, reportFilter === k && styles.filterPillActive]}
                onPress={() => setReportFilter(k)}
              >
                <Text style={[styles.filterTxt, reportFilter === k && { color: colors.white }]}>{lbl}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {reportFilter === 'flagged' ? (
            <FlatList
              data={flagged}
              keyExtractor={(f) => f.id}
              contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
              renderItem={({ item }) => (
                <View style={styles.reportCard}>
                  <Text style={styles.cardTitle}>Auto-Flagged ({item.source || 'content'})</Text>
                  <Text style={styles.cardSub}>Reason: {item.reason || 'Safety filter trigger'}</Text>
                  {Boolean(item.content) && <Text style={styles.cardSub} numberOfLines={3}>"{item.content}"</Text>}
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    {Boolean(item.authorId) && (
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                        onPress={async () => {
                          await toggleBanUserAdmin(item.authorId!, true);
                          Alert.alert('Banned', 'Author account has been banned.');
                        }}
                      >
                        <Text style={{ color: colors.rose, fontSize: 11.5, fontWeight: '800' }}>Ban Author</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.input }]}
                      onPress={async () => {
                        await deleteDoc(doc(db, 'flagged_content', item.id));
                        setFlagged((p) => p.filter((x) => x.id !== item.id));
                      }}
                    >
                      <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '800' }}>Clear</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              ListEmptyComponent={<Text style={styles.empty}>No auto-flagged content.</Text>}
            />
          ) : (
            <FlatList
              data={filteredReports}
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
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4 }}>
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                      onPress={async () => {
                        await updateReportStatusAdmin(item.id, 'resolved');
                        setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'resolved' } : x)));
                      }}
                    >
                      <Text style={{ color: colors.emerald, fontSize: 11, fontWeight: '800' }}>Resolve</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.input }]}
                      onPress={async () => {
                        await updateReportStatusAdmin(item.id, 'dismissed');
                        setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'dismissed' } : x)));
                      }}
                    >
                      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800' }}>Dismiss</Text>
                    </Pressable>
                    {item.targetType !== 'user' && (
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                        onPress={() => void handleDeleteReportedContent(item)}
                      >
                        <Text style={{ color: colors.rose, fontSize: 11, fontWeight: '800' }}>Delete Content</Text>
                      </Pressable>
                    )}
                    {Boolean((item as { targetUserId?: string }).targetUserId || item.targetType === 'user') && (
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.amberSoft }]}
                        onPress={async () => {
                          const offenderUid = (item as { targetUserId?: string }).targetUserId || item.targetId;
                          await toggleBanUserAdmin(offenderUid, true);
                          await updateReportStatusAdmin(item.id, 'resolved');
                          setReports((p) => p.map((x) => (x.id === item.id ? { ...x, status: 'resolved' } : x)));
                          Alert.alert('Offender Banned', 'User banned and report resolved.');
                        }}
                      >
                        <Text style={{ color: colors.amber, fontSize: 11, fontWeight: '800' }}>Ban Offender</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
              ListEmptyComponent={<Text style={styles.empty}>No reports in this filter.</Text>}
            />
          )}
        </View>
      )}

      {tab === 'ads' && (
        <View style={{ flex: 1 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 }}
            style={{ flexGrow: 0 }}
          >
            {(['all', 'pending', 'approved', 'active', 'paused', 'rejected'] as const).map((k) => (
              <Pressable
                key={k}
                style={[styles.filterPill, adFilter === k && styles.filterPillActive]}
                onPress={() => setAdFilter(k)}
              >
                <Text style={[styles.filterTxt, adFilter === k && { color: colors.white }]}>
                  {k.charAt(0).toUpperCase() + k.slice(1)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <FlatList
            data={filteredAds}
            keyExtractor={(a) => a.id}
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
            renderItem={({ item }) => (
              <View style={styles.reportCard}>
                {Boolean(item.mediaUrl) && (
                  <Image source={{ uri: item.mediaUrl }} style={styles.adPreview} contentFit="cover" />
                )}
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub}>
                  {item.companyName} • Status: {item.status.toUpperCase()} • ₦{Number(item.price || 15000).toLocaleString()}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {item.status === 'pending' && (
                    <>
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                        onPress={() => void handleReviewAdWithMail(item, 'approved')}
                      >
                        <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '800' }}>Approve</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                        onPress={() => {
                          setRejectAd(item);
                          setRejectReason('');
                        }}
                      >
                        <Text style={{ color: colors.rose, fontSize: 11.5, fontWeight: '800' }}>Reject</Text>
                      </Pressable>
                    </>
                  )}
                  {item.status === 'active' && (
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.amberSoft }]}
                      onPress={() => void handleReviewAdWithMail(item, 'paused')}
                    >
                      <Text style={{ color: colors.amber, fontSize: 11.5, fontWeight: '800' }}>Pause</Text>
                    </Pressable>
                  )}
                  {(item.status === 'paused' || item.status === 'approved') && (
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                      onPress={() => void handleReviewAdWithMail(item, 'active')}
                    >
                      <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '800' }}>
                        {item.status === 'paused' ? 'Resume Ad' : 'Activate'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
            ListEmptyComponent={<Text style={styles.empty}>No sponsored ads in this status.</Text>}
          />
        </View>
      )}

      {tab === 'jobs' && (
        <FlatList
          data={jobs}
          keyExtractor={(j) => j.id}
          ListHeaderComponent={
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <Pressable style={[styles.shareBtn, { flex: 1, paddingVertical: 10 }]} onPress={() => setJobModalOpen(true)}>
                <Ionicons name="add-circle-outline" size={16} color={colors.white} />
                <Text style={{ color: colors.white, fontWeight: '800', fontSize: 12.5 }}>Post Curated Job</Text>
              </Pressable>
              <Pressable
                style={[styles.orphanBtn, { flex: 1, paddingVertical: 10 }]}
                onPress={() => setSmartImportOpen(true)}
              >
                <Ionicons name="sparkles-outline" size={15} color={colors.amber} />
                <Text style={{ color: colors.amber, fontWeight: '800', fontSize: 12.5 }}>Smart Import</Text>
              </Pressable>
            </View>
          }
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
          data={topReferrers.filter(
            (u) => !refSearch.trim() || `${u.fullName} ${u.username}`.toLowerCase().includes(refSearch.trim().toLowerCase())
          )}
          keyExtractor={(u) => u.uid}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 6 }}>
              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{topReferrers.length}</Text>
                  <Text style={styles.kpiLbl}>Active Referrers</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiVal}>{totalReferralSignups}</Text>
                  <Text style={styles.kpiLbl}>Total Referrals</Text>
                </View>
              </View>
              <TextInput
                style={styles.searchInput}
                placeholder="Search referrers..."
                placeholderTextColor={colors.textDim}
                value={refSearch}
                onChangeText={setRefSearch}
              />
              <Pressable
                style={[styles.orphanBtn, { borderColor: 'rgba(244,63,94,0.4)', backgroundColor: colors.roseSoft }]}
                onPress={() =>
                  Alert.alert('Reset ALL Referrals?', 'This resets referral counts for every user back to 0.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Reset All',
                      style: 'destructive',
                      onPress: async () => {
                        await resetAdminReferrals();
                        await loadAll();
                        Alert.alert('Done', 'All referral counts reset.');
                      },
                    },
                  ])
                }
              >
                <Ionicons name="refresh-circle-outline" size={16} color={colors.rose} />
                <Text style={{ color: colors.rose, fontSize: 12, fontWeight: '800' }}>Reset All Referral Counts</Text>
              </Pressable>
            </View>
          }
          ListFooterComponent={
            referralEvents.length > 0 ? (
              <View style={{ marginTop: 14, gap: 6 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>
                  RECENT REFERRAL EVENTS ({referralEvents.length})
                </Text>
                {referralEvents.slice(0, 15).map((ev) => (
                  <View key={ev.id} style={styles.reportCard}>
                    <Text style={styles.cardSub}>
                      {ev.referredName || ev.referredUserId || 'New user'} joined via @{ev.referrerUsername || ev.referrerId || 'referrer'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : undefined
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          renderItem={({ item, index }) => (
            <View style={styles.card}>
              <Text style={{ color: colors.amber, fontWeight: '900', width: 24 }}>#{index + 1}</Text>
              <Avatar uri={item.avatar} name={item.fullName} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.fullName}</Text>
                <Text style={styles.cardSub}>@{item.username} • {item.referralCount || 0} refs</Text>
              </View>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.emeraldSoft }]}
                onPress={() => void handleGrantReferralBonus(item)}
              >
                <Text style={{ color: colors.emerald, fontSize: 11, fontWeight: '800' }}>+7d Pro</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.roseSoft }]}
                onPress={() =>
                  Alert.alert(`Reset ${item.fullName}'s Referrals?`, 'Set count to 0?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Reset',
                      style: 'destructive',
                      onPress: async () => {
                        await resetAdminReferrals(item.uid);
                        setUsers((prev) => prev.map((u) => (u.uid === item.uid ? { ...u, referralCount: 0 } : u)));
                      },
                    },
                  ])
                }
              >
                <Text style={{ color: colors.rose, fontSize: 11, fontWeight: '800' }}>Reset</Text>
              </Pressable>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No referrals recorded yet.</Text>}
        />
      )}

      {tab === 'settings' && (
        <ScrollView contentContainerStyle={[styles.scroll, { gap: 12, paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.reportCard}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Maintenance Mode</Text>
                <Text style={styles.cardSub}>Pause public traffic during upgrades</Text>
              </View>
              <Switch
                value={settings.maintenanceMode}
                onValueChange={(v) => setSettings((s) => ({ ...s, maintenanceMode: v }))}
                trackColor={{ false: colors.input, true: colors.rose }}
              />
            </View>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Allow New Registrations</Text>
                <Text style={styles.cardSub}>Enable or pause new account sign-ups</Text>
              </View>
              <Switch
                value={settings.allowRegistrations}
                onValueChange={(v) => setSettings((s) => ({ ...s, allowRegistrations: v }))}
                trackColor={{ false: colors.input, true: colors.emerald }}
              />
            </View>
          </View>

          <View style={styles.reportCard}>
            <Text style={styles.cardTitle}>Global Announcement Banner</Text>
            <Text style={styles.cardSub}>Shown live at the top of the app for all users (leave blank to hide)</Text>
            <TextInput
              style={[styles.searchInput, { marginTop: 6 }]}
              placeholder="e.g. 🎉 Referral Marathon is LIVE! Invite 5 friends for free Pro!"
              placeholderTextColor={colors.textDim}
              value={settings.announcementBanner}
              onChangeText={(v) => setSettings((s) => ({ ...s, announcementBanner: v }))}
            />
          </View>

          <View style={styles.reportCard}>
            <Text style={styles.cardTitle}>Growth & Monetization Controls</Text>
            <Text style={styles.cardSub}>Referral XP Multiplier</Text>
            <TextInput
              style={styles.searchInput}
              keyboardType="numeric"
              value={String(settings.referralMultiplier)}
              onChangeText={(v) => setSettings((s) => ({ ...s, referralMultiplier: Number(v) || 1 }))}
            />
            <Text style={[styles.cardSub, { marginTop: 6 }]}>Featured Ad Spotlight Price (NGN)</Text>
            <TextInput
              style={styles.searchInput}
              keyboardType="numeric"
              value={String(settings.featuredSpotlightPrice)}
              onChangeText={(v) => setSettings((s) => ({ ...s, featuredSpotlightPrice: Number(v) || 15000 }))}
            />
          </View>

          <Pressable style={styles.shareBtn} onPress={() => void handleSaveSettings()} disabled={savingSettings}>
            <Ionicons name="save-outline" size={18} color={colors.white} />
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 14 }}>
              {savingSettings ? 'Saving...' : 'Save Global Settings'}
            </Text>
          </Pressable>
        </ScrollView>
      )}

      {tab === 'profile' && (
        <ScrollView contentContainerStyle={[styles.scroll, { gap: 12, paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.reportCard, { alignItems: 'center', gap: 10 }]}>
            <Avatar uri={profile.avatar} name={profile.fullName} size={76} />
            <Pressable style={[styles.actionBtn, { backgroundColor: colors.brandSoft }]} onPress={() => void handlePickAdminAvatar()}>
              <Text style={{ color: colors.brandBright, fontSize: 12.5, fontWeight: '800' }}>Change Admin Avatar</Text>
            </Pressable>
          </View>

          <View style={styles.reportCard}>
            <Text style={styles.cardTitle}>Display Name</Text>
            <TextInput style={styles.searchInput} value={adminName} onChangeText={setAdminName} />
            <Text style={[styles.cardTitle, { marginTop: 8 }]}>Headline</Text>
            <TextInput style={styles.searchInput} value={adminHeadline} onChangeText={setAdminHeadline} />
          </View>

          <Pressable style={styles.shareBtn} onPress={() => void handleSaveAdminProfile()} disabled={savingProfile}>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 14 }}>
              {savingProfile ? 'Updating...' : 'Save Admin Profile'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.orphanBtn}
            onPress={async () => {
              if (!profile.email) return;
              await sendPasswordResetEmail(auth, profile.email);
              Alert.alert('Email Sent', `Password reset link sent to ${profile.email}.`);
            }}
          >
            <Ionicons name="key-outline" size={16} color={colors.amber} />
            <Text style={{ color: colors.amber, fontWeight: '800', fontSize: 13 }}>Send Password Reset Email</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* User Inspector Modal */}
      <Modal visible={Boolean(inspectUser)} transparent animationType="slide" onRequestClose={() => setInspectUser(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setInspectUser(null)}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18 }]}>
            {inspectUser && (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Avatar uri={inspectUser.avatar} name={inspectUser.fullName} size={46} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{inspectUser.fullName}</Text>
                    <Text style={styles.cardSub}>@{inspectUser.username} • {inspectUser.email}</Text>
                    <Text style={styles.cardSub}>
                      Role: {(inspectUser.role || 'user').toUpperCase()} • Tier: {(inspectUser.subscriptionTier || 'free').toUpperCase()} • Refs: {inspectUser.referralCount || 0}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 8, marginTop: 10 }}>
                  <Pressable
                    style={styles.sheetAction}
                    onPress={() => {
                      const uid = inspectUser.uid;
                      setInspectUser(null);
                      router.push(`/user/${uid}`);
                    }}
                  >
                    <Ionicons name="person-outline" size={18} color={colors.cyan} />
                    <Text style={styles.sheetActionTxt}>Open Public Profile</Text>
                  </Pressable>

                  <Pressable
                    style={styles.sheetAction}
                    onPress={() => {
                      const u = inspectUser;
                      setInspectUser(null);
                      setGrantUser(u);
                      setGrantTier(u.subscriptionTier === 'elite' ? 'elite' : 'pro');
                      setGrantDays('30');
                    }}
                  >
                    <Ionicons name="star-outline" size={18} color={colors.amber} />
                    <Text style={styles.sheetActionTxt}>Manage Subscription & Grant Days</Text>
                  </Pressable>

                  {inspectUser.uid !== profile.uid && (
                    <>
                      <Pressable style={styles.sheetAction} onPress={() => void handleToggleAdminRole(inspectUser)}>
                        <Ionicons name="shield-checkmark-outline" size={18} color={colors.brandBright} />
                        <Text style={styles.sheetActionTxt}>
                          {inspectUser.role === 'admin' ? 'Demote from Admin' : 'Promote to Admin'}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={styles.sheetAction}
                        onPress={async () => {
                          await toggleBanUserAdmin(inspectUser.uid, !inspectUser.isBanned);
                          setUsers((prev) =>
                            prev.map((u) => (u.uid === inspectUser.uid ? { ...u, isBanned: !u.isBanned } : u))
                          );
                          setInspectUser((cur) => (cur ? { ...cur, isBanned: !cur.isBanned } : null));
                        }}
                      >
                        <Ionicons name="ban-outline" size={18} color={inspectUser.isBanned ? colors.emerald : colors.amber} />
                        <Text style={styles.sheetActionTxt}>{inspectUser.isBanned ? 'Unban User' : 'Ban User'}</Text>
                      </Pressable>

                      <Pressable
                        style={styles.sheetAction}
                        onPress={() =>
                          Alert.alert('Hard Delete User?', `Permanently delete ${inspectUser.fullName} from Auth & Firestore?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete Forever',
                              style: 'destructive',
                              onPress: async () => {
                                await hardDeleteUserAdmin(inspectUser.uid);
                                setUsers((prev) => prev.filter((u) => u.uid !== inspectUser.uid));
                                setInspectUser(null);
                              },
                            },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.rose} />
                        <Text style={[styles.sheetActionTxt, { color: colors.rose }]}>Hard Delete Account</Text>
                      </Pressable>
                    </>
                  )}
                </View>
              </>
            )}
          </View>
        </Pressable>
      </Modal>

      {/* Grant Custom Subscription Days Modal */}
      <Modal visible={Boolean(grantUser)} transparent animationType="slide" onRequestClose={() => setGrantUser(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setGrantUser(null)}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18 }]}>
            <Text style={styles.cardTitle}>Manage Plan — {grantUser?.fullName}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {(['free', 'pro', 'elite'] as const).map((t) => (
                <Pressable
                  key={t}
                  style={[styles.filterPill, { flex: 1, alignItems: 'center' }, grantTier === t && styles.filterPillActive]}
                  onPress={() => setGrantTier(t)}
                >
                  <Text style={[styles.filterTxt, grantTier === t && { color: colors.white }]}>{t.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            {grantTier !== 'free' && (
              <>
                <Text style={[styles.cardSub, { marginTop: 8 }]}>Duration (Days)</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginVertical: 4 }}>
                  {['7', '30', '90', '365'].map((d) => (
                    <Pressable key={d} style={[styles.filterPill, grantDays === d && styles.filterPillActive]} onPress={() => setGrantDays(d)}>
                      <Text style={[styles.filterTxt, grantDays === d && { color: colors.white }]}>+{d}d</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={styles.searchInput}
                  keyboardType="numeric"
                  value={grantDays}
                  onChangeText={setGrantDays}
                  placeholder="Custom days"
                  placeholderTextColor={colors.textDim}
                />
              </>
            )}
            <Pressable style={[styles.shareBtn, { marginTop: 10 }]} onPress={() => void handleGrantSubscription()}>
              <Text style={{ color: colors.white, fontWeight: '800' }}>Apply Plan</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Reject Ad Reason Modal */}
      <Modal visible={Boolean(rejectAd)} transparent animationType="slide" onRequestClose={() => setRejectAd(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setRejectAd(null)}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18 }]}>
            <Text style={styles.cardTitle}>Reject Ad: {rejectAd?.title}</Text>
            <TextInput
              style={[styles.searchInput, { marginTop: 8, minHeight: 72 }]}
              multiline
              placeholder="Enter rejection reason (sent to advertiser)..."
              placeholderTextColor={colors.textDim}
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <Pressable
              style={[styles.shareBtn, { backgroundColor: colors.rose, marginTop: 10 }]}
              onPress={async () => {
                if (!rejectAd) return;
                const ad = rejectAd;
                setRejectAd(null);
                await handleReviewAdWithMail(ad, 'rejected', rejectReason.trim() || 'Did not meet advert guidelines');
              }}
            >
              <Text style={{ color: colors.white, fontWeight: '800' }}>Confirm Rejection</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Curated External Job Modal */}
      <Modal visible={jobModalOpen} transparent animationType="slide" onRequestClose={() => setJobModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setJobModalOpen(false)}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18, gap: 8 }]}>
            <Text style={styles.cardTitle}>Post Curated External Job</Text>
            <TextInput style={styles.searchInput} placeholder="Job Title *" placeholderTextColor={colors.textDim} value={jobTitle} onChangeText={setJobTitle} />
            <TextInput style={styles.searchInput} placeholder="Company Name *" placeholderTextColor={colors.textDim} value={jobCompany} onChangeText={setJobCompany} />
            <TextInput style={styles.searchInput} placeholder="Location (e.g. Remote, Lagos)" placeholderTextColor={colors.textDim} value={jobLocation} onChangeText={setJobLocation} />
            <TextInput style={styles.searchInput} placeholder="Salary (optional)" placeholderTextColor={colors.textDim} value={jobSalary} onChangeText={setJobSalary} />
            <TextInput style={styles.searchInput} placeholder="External Apply URL (optional)" placeholderTextColor={colors.textDim} value={jobApplyUrl} onChangeText={setJobApplyUrl} />
            <TextInput style={[styles.searchInput, { minHeight: 72 }]} multiline placeholder="Job Description" placeholderTextColor={colors.textDim} value={jobDesc} onChangeText={setJobDesc} />
            <Pressable style={styles.shareBtn} onPress={() => void handleCreateCuratedJob()}>
              <Text style={{ color: colors.white, fontWeight: '800' }}>Publish Job</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Smart Job Import Modal */}
      <Modal visible={smartImportOpen} transparent animationType="slide" onRequestClose={() => setSmartImportOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSmartImportOpen(false)}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18, gap: 8 }]}>
            <Text style={styles.cardTitle}>Smart Bulk Job Import</Text>
            <Text style={styles.cardSub}>Paste raw job listings text (one or multiple roles) and we will parse & publish them automatically.</Text>
            <TextInput
              style={[styles.searchInput, { minHeight: 140, textAlignVertical: 'top' }]}
              multiline
              placeholder="Paste job listings here..."
              placeholderTextColor={colors.textDim}
              value={smartImportText}
              onChangeText={setSmartImportText}
            />
            <Pressable style={styles.shareBtn} onPress={() => void handleSmartImportJobs()} disabled={importingJobs}>
              <Text style={{ color: colors.white, fontWeight: '800' }}>
                {importingJobs ? 'Importing...' : 'Parse & Publish Jobs'}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  tabChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  tabTxt: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  scroll: { padding: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48.3%', backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 5 },
  statVal: { color: colors.white, fontSize: 24, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  list: { padding: 14, gap: 9 },
  searchInput: { backgroundColor: colors.input, borderRadius: 12, padding: 11, color: colors.white, borderWidth: 1, borderColor: colors.border, fontSize: 13.5 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  filterTxt: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  kpiVal: { color: colors.white, fontSize: 18, fontWeight: '900' },
  kpiLbl: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  orphanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.brand,
  },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  reportCard: { backgroundColor: colors.card, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: colors.border, gap: 5 },
  cardTitle: { color: colors.white, fontSize: 14, fontWeight: '800' },
  cardSub: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  actionBtn: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: 40, fontSize: 13.5 },
  adPreview: { width: '100%', height: 140, borderRadius: 10, marginBottom: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.72)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  sheetActionTxt: { color: colors.white, fontSize: 14, fontWeight: '700' },
});
