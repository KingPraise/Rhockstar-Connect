import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { STARDOM_TIERS, useGamificationStore } from '../lib/gamification';
import { GradientButton } from './GradientButton';
import { colors, gradients } from '../theme/colors';

export function LevelUpModal() {
  const { levelUpRank, levelUpXP, clearLevelUp } = useGamificationStore();

  useEffect(() => {
    if (levelUpRank) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [levelUpRank]);

  if (!levelUpRank) return null;

  const tierMeta =
    STARDOM_TIERS.find((t) => t.rank.toLowerCase() === levelUpRank.toLowerCase()) ||
    STARDOM_TIERS[0];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={clearLevelUp}>
      <View style={styles.backdrop}>
        <LinearGradient
          colors={['#3b0764', '#0f172a']}
          style={[styles.card, { borderColor: `${tierMeta.color}88` }]}
        >
          <View style={[styles.trophy, { borderColor: tierMeta.color, backgroundColor: `${tierMeta.color}24` }]}>
            <Ionicons name="trophy" size={40} color={tierMeta.color} />
          </View>
          <Text style={[styles.kicker, { color: tierMeta.color }]}>
            LEVEL {tierMeta.level} UNLOCKED!
          </Text>
          <Text style={styles.rank}>{levelUpRank}</Text>
          <Text style={styles.sub}>{tierMeta.description}</Text>

          <View style={[styles.flairBox, { borderColor: `${tierMeta.color}55` }]}>
            <Ionicons name="sparkles" size={15} color={tierMeta.color} />
            <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '800' }}>
              Unlocked Profile & Chat Flair: Lv.{tierMeta.level} {tierMeta.rank}
            </Text>
          </View>

          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            Total Stardom XP: {levelUpXP.toLocaleString()} XP
          </Text>

          <GradientButton
            title="Keep Climbing!"
            onPress={clearLevelUp}
            colors={gradients.brand}
            style={{ width: '100%', marginTop: 4 }}
          />
          <Pressable onPress={clearLevelUp} style={{ paddingVertical: 4 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, fontWeight: '700' }}>Dismiss</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
  },
  trophy: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kicker: { fontSize: 11.5, fontWeight: '900', letterSpacing: 1.4 },
  rank: { color: colors.white, fontSize: 30, fontWeight: '900' },
  sub: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  flairBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderWidth: 1,
  },
});
