import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STARDOM_TIERS, useGamificationStore } from '../lib/gamification';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

export function StardomInfoModal() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { stardomInfoOpen, setStardomInfoOpen } = useGamificationStore();

  if (!stardomInfoOpen) return null;

  const myXP = Number(profile?.stardomXP || 0);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => setStardomInfoOpen(false)}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.head}>
            <View>
              <Text style={styles.title}>Stardom Ranks & XP</Text>
              <Text style={styles.sub}>Earn XP daily from check-ins, posts, comments & messages</Text>
            </View>
            <Pressable onPress={() => setStardomInfoOpen(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.white} />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 8 }}>
            {STARDOM_TIERS.map((tier) => {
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
            })}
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
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { color: colors.white, fontSize: 17.5, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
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
});
