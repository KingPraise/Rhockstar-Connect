import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import {
  checkIsFollowing,
  fetchJobs,
  toggleFollow,
  type JobListing,
} from '../../src/lib/services';
import { formatLocation } from '../../src/lib/age';
import { useAuthStore, type UserProfile } from '../../src/store/useAuthStore';
import { Avatar } from '../../src/components/Avatar';
import { promptGuestAuth } from '../../src/components/AuthRequiredModal';
import { colors } from '../../src/theme/colors';

export default function CompanyStorefrontScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [company, setCompany] = useState<UserProfile | null>(null);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) return;
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDocs(
          query(collection(db, 'users'), where('username', '==', username.toLowerCase()), limit(1))
        );
        if (!snap.empty) {
          const comp = { uid: snap.docs[0].id, ...snap.docs[0].data() } as UserProfile;
          setCompany(comp);
          const allJobs = await fetchJobs(120);
          setJobs(
            allJobs.filter((j) => j.companyId === comp.uid || j.employerId === comp.uid)
          );
          if (profile?.uid && profile.uid !== comp.uid) {
            setIsFollowing(await checkIsFollowing(profile.uid, comp.uid));
          }
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [username, profile?.uid]);

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.cyan} size="large" />
      </View>
    );
  }

  if (!company) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={{ color: colors.textMuted, fontSize: 15 }}>Company not found.</Text>
        <Pressable onPress={() => router.back()} style={[styles.btnPri, { flex: 0, paddingHorizontal: 22 }]}>
          <Text style={styles.btnTxt}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isOwner = profile?.uid === company.uid;

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
      <LinearGradient colors={['#0369a1', '#1e3a8a', '#060916']} style={[styles.cover, { paddingTop: insets.top + 8 }]}>
        {Boolean(company.coverImage) && (
          <Image source={{ uri: company.coverImage }} style={StyleSheet.absoluteFill} contentFit="cover" />
        )}
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
      </LinearGradient>

      <View style={styles.card}>
        <View style={styles.avatarWrap}>
          <Avatar uri={company.avatar} name={company.fullName} size={78} borderColor={colors.cyan} />
        </View>
        <Text style={styles.name}>{company.fullName}</Text>
        <Text style={styles.handle}>@{company.username} • Verified Employer</Text>

        {/* Company Metadata Pills */}
        {(company.industry || company.companySize || company.foundedYear) && (
          <View style={styles.metaWrap}>
            {Boolean(company.industry) && (
              <View style={styles.metaChip}>
                <Text style={styles.metaTxt}>{company.industry}</Text>
              </View>
            )}
            {Boolean(company.companySize) && (
              <View style={styles.metaChip}>
                <Text style={styles.metaTxt}>👥 {company.companySize}</Text>
              </View>
            )}
            {Boolean(company.foundedYear) && (
              <View style={styles.metaChip}>
                <Text style={styles.metaTxt}>Est. {company.foundedYear}</Text>
              </View>
            )}
          </View>
        )}

        {Boolean(company.headline) && <Text style={styles.bio}>{company.headline}</Text>}
        {Boolean(company.bio) && <Text style={styles.bio}>{company.bio}</Text>}
        {Boolean(formatLocation(company.location)) && (
          <Text style={styles.loc}>📍 {formatLocation(company.location)}</Text>
        )}

        {company.portfolio && company.portfolio.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 }}>
            {company.portfolio.map((link, idx) => (
              <Pressable
                key={idx}
                style={styles.metaChip}
                onPress={() => void Linking.openURL(link.startsWith('http') ? link : `https://${link}`)}
              >
                <Text style={{ color: colors.cyan, fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
                  🔗 {link.replace(/^https?:\/\//i, '')}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {isOwner ? (
          <View style={styles.btnRow}>
            <Pressable style={styles.btnSec} onPress={() => router.push('/edit-profile')}>
              <Text style={styles.btnTxt}>Edit Storefront</Text>
            </Pressable>
            <Pressable style={styles.btnPri} onPress={() => router.push('/jobs-post' as never)}>
              <Text style={styles.btnTxt}>+ Post Job</Text>
            </Pressable>
            <Pressable style={styles.btnSec} onPress={() => router.push('/employer/ats' as never)}>
              <Text style={styles.btnTxt}>ATS Kanban</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <Pressable
              style={[styles.btnPri, isFollowing && styles.btnSec]}
              onPress={async () => {
                if (!profile) {
                  promptGuestAuth('follow companies');
                  return;
                }
                const next = await toggleFollow(profile, company.uid, isFollowing);
                setIsFollowing(next);
              }}
            >
              <Text style={styles.btnTxt}>{isFollowing ? 'Following' : 'Follow Company'}</Text>
            </Pressable>
            {Boolean(company.website) && (
              <Pressable
                style={styles.btnSec}
                onPress={() =>
                  void Linking.openURL(
                    company.website!.startsWith('http') ? company.website! : `https://${company.website}`
                  )
                }
              >
                <Text style={styles.btnTxt}>Website</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <Text style={styles.section}>Open Roles ({jobs.length})</Text>
      <View style={{ paddingHorizontal: 14, gap: 10 }}>
        {jobs.map((j) => (
          <Pressable
            key={j.id}
            style={styles.jobCard}
            onPress={() => router.push(`/(tabs)/jobs?jobId=${j.id}` as never)}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.jobTitle}>{j.title}</Text>
              {Boolean(j.department) && (
                <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>{j.department}</Text>
              )}
            </View>
            <Text style={styles.jobMeta}>
              {j.location} • {j.type} • {j.salary}
            </Text>
          </Pressable>
        ))}
        {jobs.length === 0 && (
          <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 18 }}>
            No active job openings right now.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  cover: { height: 126, paddingHorizontal: 14 },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(15,23,42,0.72)', alignItems: 'center', justifyContent: 'center' },
  card: { marginHorizontal: 14, marginTop: -38, backgroundColor: colors.card, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.borderStrong, gap: 5 },
  avatarWrap: { alignSelf: 'flex-start', borderRadius: 44, borderWidth: 4, borderColor: colors.card, marginTop: -44, marginBottom: 6 },
  name: { color: colors.white, fontSize: 21, fontWeight: '900' },
  handle: { color: colors.cyan, fontSize: 12.5, fontWeight: '700' },
  metaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  metaChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border },
  metaTxt: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
  bio: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, marginTop: 4 },
  loc: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btnPri: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#0284c7', alignItems: 'center' },
  btnSec: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  btnTxt: { color: colors.white, fontSize: 12.5, fontWeight: '800' },
  section: { color: colors.white, fontSize: 16, fontWeight: '800', marginHorizontal: 16, marginTop: 18, marginBottom: 10 },
  jobCard: { backgroundColor: colors.card, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: colors.border, gap: 3 },
  jobTitle: { color: colors.white, fontSize: 14.5, fontWeight: '800', flex: 1 },
  jobMeta: { color: colors.textMuted, fontSize: 12 },
});
