import { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { fetchReferredUsers } from '../src/lib/services';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { colors, gradients } from '../src/theme/colors';

export default function ReferralsScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const [referred, setReferred] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (!profile?.uid) return;
    void fetchReferredUsers(profile.uid, profile.username).then(setReferred);
  }, [profile?.uid]);

  const code = profile?.referralCode || profile?.username || '';
  const link = `https://rhockstarconnect.com/register?ref=${encodeURIComponent(code)}`;

  const handleShare = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await Share.share({
      message: `Join me on Rhockstar Connect — networking, jobs & 18+ dating in one app! Use my referral code @${code}:\n${link}`,
    }).catch(() => {});
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Referrals & Rewards</Text>
        <View style={{ width: 32 }} />
      </View>

      <FlatList
        data={referred}
        keyExtractor={(u) => u.uid}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 14 }}>
            <LinearGradient colors={['#4c1d95', '#1e1b4b']} style={styles.heroCard}>
              <Ionicons name="gift" size={34} color={colors.amber} />
              <Text style={styles.heroTitle}>Invite Friends, Earn +50 XP</Text>
              <Text style={styles.heroSub}>
                Every friend who registers with your username boosts your Stardom Rank and referral leaderboard standing.
              </Text>

              <View style={styles.codeBox}>
                <Text style={styles.codeLbl}>YOUR CODE</Text>
                <Text style={styles.codeVal}>@{code}</Text>
              </View>

              <GradientButton
                title="Share Invite Link"
                onPress={handleShare}
                colors={gradients.brand}
                icon={<Ionicons name="share-social-outline" size={18} color={colors.white} />}
              />
            </LinearGradient>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statNum}>{Math.max(profile?.referralCount || 0, referred.length)}</Text>
                <Text style={styles.statLbl}>Total Referrals</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNum, { color: colors.amber }]}>
                  {Math.max(profile?.referralCount || 0, referred.length) * 50}
                </Text>
                <Text style={styles.statLbl}>XP Earned</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>People You Invited ({referred.length})</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.userRow}
            onPress={() => router.push(`/user/${item.uid}`)}
          >
            <Avatar uri={item.avatar} name={item.fullName} size={42} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.fullName}</Text>
              <Text style={styles.handle}>@{item.username}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={18} color={colors.emerald} />
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No referrals yet — share your invite link to get started!</Text>
        }
      />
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
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 4 },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  content: { padding: 14, gap: 10 },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    alignItems: 'center',
  },
  heroTitle: { color: colors.white, fontSize: 21, fontWeight: '900', textAlign: 'center' },
  heroSub: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  codeBox: {
    width: '100%',
    backgroundColor: 'rgba(6,9,22,0.55)',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  codeLbl: { color: colors.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  codeVal: { color: colors.cyan, fontSize: 22, fontWeight: '900', marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statNum: { color: colors.white, fontSize: 24, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 4 },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.white, fontSize: 14, fontWeight: '700' },
  handle: { color: colors.textMuted, fontSize: 12 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: 20, fontSize: 13 },
});
