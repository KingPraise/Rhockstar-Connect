import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STARDOM_TIERS, useGamificationStore } from '../lib/gamification';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

const XP_ACTIONS = [
  { label: 'Daily Active Check-In', xp: '+10 XP', icon: 'calendar-outline' as const },
  { label: 'Publish a Feed Post', xp: '+15 XP', icon: 'create-outline' as const },
  { label: 'Comment or Reply on Posts', xp: '+5 XP', icon: 'chatbubble-outline' as const },
  { label: 'Send Direct or Community Messages', xp: '+2 XP', icon: 'paper-plane-outline' as const },
  { label: 'Verified Friend Referral Signup', xp: '+50 XP', icon: 'gift-outline' as const },
];

const MULTIPLIERS = [
  { days: '3+ Day Streak', mult: '1.1x XP Boost', color: '#38bdf8' },
  { days: '7+ Day Streak', mult: '1.25x XP Boost', color: '#a855f7' },
  { days: '30+ Day Streak', mult: '1.5x XP Boost', color: '#f59e0b' },
];

export function StardomInfoModal() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { stardomInfoOpen, setStardomInfoOpen } = useGamificationStore();
  const [tab, setTab] = useState<'ranks' | 'earn'>('ranks');

  if (!stardomInfoOpen) return null;

  const myXP = Number(profile?.stardomXP || 0);
  const myStreak = Number(profile?.streakCount || 0);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => setStardomInfoOpen(false)}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Stardom Ranks & XP Guide</Text>
              <Text style={styles.sub}>
                Your XP: {myXP.toLocaleString()} • Active Streak: {myStreak}d 🔥
              </Text>
            </View>
            <Pressable onPress={() => setStardomInfoOpen(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.white} />
            </Pressable>
          </View>

          <View style={styles.seg}>
            <Pressable
              style={[styles.segBtn, tab === 'ranks' && styles.segActive]}
              onPress={() => setTab('ranks')}
            >
              <Text style={[styles.segTxt, tab === 'ranks' && { color: colors.white }]}>
                Rank Tiers
              </Text>
            </Pressable>
            <Pressable
              style={[styles.segBtn, tab === 'earn' && styles.segActive]}
              onPress={() => setTab('earn')}
            >
              <Text style={[styles.segTxt, tab === 'earn' && { color: colors.white }]}>
                How to Earn & Multipliers
              </Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={{ gap: 9 }}>
            {tab === 'ranks' ? (
              STARDOM_TIERS.map((tier) => {
                const unlocked = myXP >= tier.minXP;
                return (
                  <View
                    key={tier.rank}
                    style={[styles.row, unlocked && { borderColor: `${tier.color}66` }]}
                  >
                    <View style={[styles.lvBadge, { backgroundColor: `${tier.color}22` }]}>
                      <Text style={[styles.lvTxt, { color: tier.color }]}>L{tier.level}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={[styles.rankName, { color: tier.color }]}>{tier.rank}</Text>
                        <Text style={styles.xpReq}>{tier.minXP.toLocaleString()}+ XP</Text>
                      </View>
                      <Text style={styles.desc}>{tier.description}</Text>
                    </View>
                    <Ionicons
                      name={unlocked ? 'checkmark-circle' : 'lock-closed-outline'}
                      size={17}
                      color={unlocked ? colors.emerald : colors.textDim}
                    />
                  </View>
                );
              })
            ) : (
              <>
                <Text style={styles.secTitle}>Ways to Earn XP</Text>
                {XP_ACTIONS.map((a) => (
                  <View key={a.label} style={styles.row}>
                    <Ionicons name={a.icon} size={18} color={colors.brandBright} />
                    <Text style={{ flex: 1, color: colors.white, fontSize: 13.5, fontWeight: '700' }}>
                      {a.label}
                    </Text>
                    <Text style={{ color: colors.emerald, fontSize: 13, fontWeight: '900' }}>
                      {a.xp}
                    </Text>
                  </View>
                ))}

                <Text style={styles.secTitle}>Daily Streak Multipliers</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {MULTIPLIERS.map((m) => (
                    <View key={m.days} style={[styles.multCard, { borderColor: `${m.color}55` }]}>
                      <Ionicons name="flame" size={16} color={m.color} />
                      <Text style={{ color: colors.white, fontSize: 11.5, fontWeight: '800' }}>
                        {m.days}
                      </Text>
                      <Text style={{ color: m.color, fontSize: 11, fontWeight: '900' }}>
                        {m.mult}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.ruleBox}>
                  <Text style={{ color: colors.amber, fontSize: 12.5, fontWeight: '800' }}>
                    Fair Play & Anti-Spam Policy
                  </Text>
                  <Text style={styles.desc}>
                    Rapid repetitive messages, spam comments, and self-referrals are automatically throttled and excluded from XP awards to keep rankings fair for everyone.
                  </Text>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.78)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 11,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { color: colors.white, fontSize: 17.5, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: colors.input, borderRadius: 11, padding: 3, gap: 4 },
  segBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segActive: { backgroundColor: colors.brand },
  segTxt: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  secTitle: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lvBadge: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  lvTxt: { fontSize: 12, fontWeight: '900' },
  rankName: { fontSize: 14, fontWeight: '800' },
  xpReq: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  desc: { color: colors.textSecondary, fontSize: 12, marginTop: 2, lineHeight: 17 },
  multCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
  },
  ruleBox: {
    backgroundColor: colors.card,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
  },
});
