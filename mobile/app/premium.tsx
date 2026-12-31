import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CURRENCIES, formatFromNGN, useCurrencyStore } from '../src/lib/currency';
import { useAuthStore } from '../src/store/useAuthStore';
import { colors } from '../src/theme/colors';

const PLANS = [
  {
    id: 'free' as const,
    name: 'Free Explorer',
    accent: '#94a3b8',
    monthlyNGN: 0,
    yearlyNGN: 0,
    perks: [
      'Public social feed, posts, 5-min videos & polls',
      'Join public communities & real-time DMs',
      'Up to 2 job applications & standard 18+ dating grid',
      'Earn Stardom XP, daily streaks & referral rewards',
    ],
  },
  {
    id: 'pro' as const,
    name: 'Rhockstar Pro',
    accent: '#38bdf8',
    badge: 'MOST POPULAR',
    monthlyNGN: 3500,
    yearlyNGN: 35000,
    perks: [
      'Verified Cyan Checkmark Badge across posts, DMs & search',
      'See Who Viewed Your Profile & full Career Insights',
      'Unlimited Job Applications & Featured Role access',
      'Premium Network Filters (Verified, Executives, Top Viewed)',
      'Double-Blind Incognito Dating & boosted daily swipes',
    ],
  },
  {
    id: 'elite' as const,
    name: 'Rhockstar Elite',
    accent: '#f59e0b',
    badge: 'VIP & EMPLOYERS',
    monthlyNGN: 10000,
    yearlyNGN: 100000,
    perks: [
      'Prestigious Gold Checkmark Badge & priority feed visibility',
      'Everything in Pro + Unlimited Dating Swipes & Profile Boost',
      'Full Employer ATS Kanban, Smart Job Import & Storefront',
      'Priority ad campaign review & dedicated VIP support',
    ],
  },
];

export default function PremiumScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { currency, setCurrency, hydrate } = useCurrencyStore();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    void hydrate();
  }, []);

  const currentTier = profile?.subscriptionTier || 'free';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <Ionicons name="close" size={22} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Rhockstar Memberships</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Multi-Currency Selector */}
      <View style={styles.currBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 8 }}>
          {CURRENCIES.map((c) => {
            const active = currency === c.code;
            return (
              <Pressable
                key={c.code}
                style={[styles.currChip, active && styles.currChipActive]}
                onPress={() => setCurrency(c.code)}
              >
                <Text style={[styles.currTxt, active && { color: colors.white }]}>
                  {c.symbol} {c.code}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}>
        {/* Active Plan Banner */}
        <LinearGradient colors={['#3b0764', '#0f172a']} style={styles.hero}>
          <Ionicons name="diamond" size={30} color={colors.amber} />
          <Text style={styles.heroTitle}>Elevate Your Network & Reach</Text>
          <Text style={styles.heroSub}>
            Your current plan: <Text style={{ color: colors.white, fontWeight: '900' }}>{currentTier.toUpperCase()}</Text>
            {profile?.premiumUntil
              ? ` • Active until ${new Date(profile.premiumUntil).toLocaleDateString()}`
              : ''}
          </Text>

          <View style={styles.cycleToggle}>
            {(['monthly', 'yearly'] as const).map((b) => {
              const active = billing === b;
              return (
                <Pressable
                  key={b}
                  style={[styles.cycleBtn, active && styles.cycleActive]}
                  onPress={() => setBilling(b)}
                >
                  <Text style={[styles.cycleTxt, active && { color: colors.white }]}>
                    {b === 'monthly' ? 'Monthly' : 'Annual (Save 17%)'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>

        {PLANS.map((plan) => {
          const isCurrent = currentTier === plan.id;
          const priceNGN = billing === 'monthly' ? plan.monthlyNGN : plan.yearlyNGN;
          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                { borderColor: isCurrent ? colors.emerald : `${plan.accent}55` },
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.planName, { color: plan.accent }]}>{plan.name}</Text>
                {plan.badge && (
                  <View style={[styles.planBadge, { backgroundColor: `${plan.accent}22` }]}>
                    <Text style={{ color: plan.accent, fontSize: 10, fontWeight: '900' }}>
                      {plan.badge}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={styles.price}>
                {priceNGN === 0 ? 'Free' : formatFromNGN(priceNGN, currency)}
                {priceNGN > 0 && (
                  <Text style={styles.pricePer}>
                    {' '}
                    / {billing === 'monthly' ? 'month' : 'year'}
                  </Text>
                )}
              </Text>

              <View style={{ gap: 7, marginVertical: 6 }}>
                {plan.perks.map((perk) => (
                  <View key={perk} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                    <Ionicons name="checkmark-circle" size={16} color={plan.accent} style={{ marginTop: 1 }} />
                    <Text style={styles.perkTxt}>{perk}</Text>
                  </View>
                ))}
              </View>

              {isCurrent ? (
                <View style={styles.currentBtn}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.emerald} />
                  <Text style={{ color: colors.emerald, fontSize: 13.5, fontWeight: '800' }}>
                    Current Active Plan
                  </Text>
                </View>
              ) : plan.id !== 'free' ? (
                <Pressable
                  style={[styles.upgradeBtn, { backgroundColor: plan.accent }]}
                  onPress={() => void Linking.openURL('https://rhockstarconnect.com/premium')}
                >
                  <Text style={{ color: '#020617', fontSize: 14, fontWeight: '900' }}>
                    Continue on rhockstarconnect.com
                  </Text>
                  <Ionicons name="open-outline" size={16} color="#020617" />
                </Pressable>
              ) : null}
            </View>
          );
        })}

        <Pressable
          style={styles.refTip}
          onPress={() => router.push('/referrals')}
        >
          <Ionicons name="gift-outline" size={20} color={colors.emerald} />
          <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
            Tip: Invite 3 friends to unlock 7 days of Rhockstar Pro for free!
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.emerald} />
        </Pressable>
      </ScrollView>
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
  title: { color: colors.white, fontSize: 17, fontWeight: '900' },
  currBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  currChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  currChipActive: { backgroundColor: colors.brand, borderColor: colors.brandBright },
  currTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  hero: {
    borderRadius: 22,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  heroSub: { color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
  cycleToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(6,9,22,0.6)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
    marginTop: 6,
    width: '100%',
  },
  cycleBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  cycleActive: { backgroundColor: colors.brand },
  cycleTxt: { color: colors.textMuted, fontSize: 12.5, fontWeight: '800' },
  planCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    gap: 8,
  },
  planName: { fontSize: 18, fontWeight: '900' },
  planBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  price: { color: colors.white, fontSize: 28, fontWeight: '900' },
  pricePer: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  perkTxt: { flex: 1, color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  currentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.emeraldSoft,
    marginTop: 4,
  },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 13,
    marginTop: 4,
  },
  refTip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.emeraldSoft,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
  },
});
