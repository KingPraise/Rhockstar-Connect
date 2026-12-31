import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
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
import { claimReferralReward } from '../src/lib/api';
import { fetchReferredUsers } from '../src/lib/services';
import { useAuthStore, type UserProfile } from '../src/store/useAuthStore';
import { Avatar } from '../src/components/Avatar';
import { GradientButton } from '../src/components/GradientButton';
import { showToast } from '../src/components/ToastBanner';
import { colors, gradients } from '../src/theme/colors';

const REFERRAL_TIERS = [
  {
    id: 'tier_starter',
    name: 'Starter Connector',
    required: 3,
    perk: '7 Days Rhockstar Pro Membership',
    accent: '#38bdf8',
  },
  {
    id: 'tier_bronze',
    name: 'Bronze Ambassador',
    required: 5,
    perk: '7 Days Profile Boost in Discovery',
    accent: '#fb923c',
  },
  {
    id: 'tier_silver',
    name: 'Silver Influencer',
    required: 10,
    perk: '"Featured Professional" Badge + 20 Extra Job Apps',
    accent: '#c084fc',
  },
  {
    id: 'tier_gold',
    name: 'Gold Rhockstar',
    required: 25,
    perk: '30 Days VIP Pro + "Rhockstar Legend" Badge',
    accent: '#f59e0b',
  },
];

export default function ReferralsScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useAuthStore();
  const [referred, setReferred] = useState<UserProfile[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;
    void fetchReferredUsers(profile.uid, profile.username).then(setReferred);
  }, [profile?.uid]);

  const code = profile?.referralCode || profile?.username || '';
  const link = `https://rhockstarconnect.com/register?ref=${encodeURIComponent(code)}`;
  const shareText = `Join me on Rhockstar Connect — networking, jobs & 18+ dating in one app! Use my referral code @${code}:\n${link}`;
  const totalInvites = Math.max(Number(profile?.referralCount || 0), referred.length);
  const claimed = new Set(profile?.claimedRewards || []);
  const progressPct = Math.min(100, Math.round((totalInvites / 25) * 100));

  const handleNativeShare = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await Share.share({ message: shareText, url: link }).catch(() => {});
  };

  const handleChannelShare = (channel: 'whatsapp' | 'x' | 'facebook') => {
    const encodedMsg = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(link);
    const url =
      channel === 'whatsapp'
        ? `https://wa.me/?text=${encodedMsg}`
        : channel === 'x'
          ? `https://twitter.com/intent/tweet?text=${encodedMsg}`
          : `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    void Linking.openURL(url).catch(() => void handleNativeShare());
  };

  const handleClaim = async (tierId: string) => {
    if (!profile || claimingId) return;
    setClaimingId(tierId);
    try {
      await claimReferralReward(tierId);
      const nextClaimed = Array.from(new Set([...(profile.claimedRewards || []), tierId]));
      setProfile({ ...profile, claimedRewards: nextClaimed });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast('Milestone reward claimed!', 'success');
    } catch (err) {
      Alert.alert('Could Not Claim', (err as Error).message || 'Please try again.');
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Referrals & Milestone Rewards</Text>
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
              <Text style={styles.heroTitle}>Invite Friends, Unlock Free Pro</Text>
              <Text style={styles.heroSub}>
                Earn +50 Stardom XP per friend and claim free Rhockstar Pro, Profile Boosts, and exclusive badges!
              </Text>

              <View style={styles.codeBox}>
                <Text style={styles.codeLbl}>YOUR INVITE LINK & CODE</Text>
                <Text style={styles.codeVal}>@{code}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }} numberOfLines={1}>
                  {link}
                </Text>
              </View>

              <GradientButton
                title="Copy / Share Invite Link"
                onPress={handleNativeShare}
                colors={gradients.brand}
                style={{ width: '100%' }}
                icon={<Ionicons name="share-social-outline" size={18} color={colors.white} />}
              />

              <View style={styles.socialRow}>
                <Pressable
                  style={[styles.socialBtn, { backgroundColor: 'rgba(34,197,94,0.18)', borderColor: '#22c55e' }]}
                  onPress={() => handleChannelShare('whatsapp')}
                >
                  <Ionicons name="logo-whatsapp" size={16} color="#4ade80" />
                  <Text style={styles.socialTxt}>WhatsApp</Text>
                </Pressable>
                <Pressable
                  style={[styles.socialBtn, { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: colors.borderStrong }]}
                  onPress={() => handleChannelShare('x')}
                >
                  <Ionicons name="logo-twitter" size={16} color={colors.white} />
                  <Text style={styles.socialTxt}>Post on X</Text>
                </Pressable>
                <Pressable
                  style={[styles.socialBtn, { backgroundColor: 'rgba(59,130,246,0.18)', borderColor: '#3b82f6' }]}
                  onPress={() => handleChannelShare('facebook')}
                >
                  <Ionicons name="logo-facebook" size={16} color="#60a5fa" />
                  <Text style={styles.socialTxt}>Facebook</Text>
                </Pressable>
              </View>
            </LinearGradient>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statNum}>{totalInvites}</Text>
                <Text style={styles.statLbl}>Verified Invites</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNum, { color: colors.amber }]}>{totalInvites * 50}</Text>
                <Text style={styles.statLbl}>Bonus XP Earned</Text>
              </View>
            </View>

            {/* Milestone Progress Bar & 4 Reward Tiers */}
            <View style={styles.tierBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.sectionTitle}>Milestone Rewards</Text>
                <Text style={{ color: colors.brandBright, fontSize: 12.5, fontWeight: '800' }}>
                  {totalInvites} / 25 Invites
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${progressPct}%` }]} />
              </View>

              {REFERRAL_TIERS.map((tier) => {
                const isClaimed = claimed.has(tier.id);
                const unlocked = totalInvites >= tier.required;
                return (
                  <View
                    key={tier.id}
                    style={[
                      styles.tierRow,
                      unlocked && { borderColor: `${tier.accent}66` },
                    ]}
                  >
                    <View style={[styles.reqCircle, { backgroundColor: `${tier.accent}22` }]}>
                      <Text style={{ color: tier.accent, fontSize: 13, fontWeight: '900' }}>
                        {tier.required}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tierName, { color: tier.accent }]}>{tier.name}</Text>
                      <Text style={styles.tierPerk}>{tier.perk}</Text>
                    </View>
                    {isClaimed ? (
                      <View style={styles.claimedPill}>
                        <Ionicons name="checkmark-circle" size={14} color={colors.emerald} />
                        <Text style={{ color: colors.emerald, fontSize: 11.5, fontWeight: '800' }}>
                          Claimed
                        </Text>
                      </View>
                    ) : unlocked ? (
                      <Pressable
                        style={styles.claimBtn}
                        disabled={claimingId === tier.id}
                        onPress={() => void handleClaim(tier.id)}
                      >
                        <Text style={{ color: colors.white, fontSize: 12, fontWeight: '800' }}>
                          {claimingId === tier.id ? '...' : 'Claim'}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={{ color: colors.textDim, fontSize: 11.5, fontWeight: '700' }}>
                        {tier.required - totalInvites} more
                      </Text>
                    )}
                  </View>
                );
              })}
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
    padding: 18,
    gap: 11,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    alignItems: 'center',
  },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  heroSub: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  codeBox: {
    width: '100%',
    backgroundColor: 'rgba(6,9,22,0.55)',
    borderRadius: 14,
    padding: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  codeLbl: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  codeVal: { color: colors.cyan, fontSize: 22, fontWeight: '900', marginTop: 2 },
  socialRow: { flexDirection: 'row', gap: 8, width: '100%' },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  socialTxt: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statNum: { color: colors.white, fontSize: 24, fontWeight: '900' },
  statLbl: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  tierBox: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 15,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.input, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brandBright, borderRadius: 4 },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reqCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  tierName: { fontSize: 13.5, fontWeight: '800' },
  tierPerk: { color: colors.textSecondary, fontSize: 12, marginTop: 1 },
  claimedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.emeraldSoft,
  },
  claimBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.brand,
  },
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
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
