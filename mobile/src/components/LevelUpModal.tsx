import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { useGamificationStore } from '../lib/gamification';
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

  return (
    <Modal visible transparent animationType="fade" onRequestClose={clearLevelUp}>
      <View style={styles.backdrop}>
        <LinearGradient colors={['#3b0764', '#0f172a']} style={styles.card}>
          <View style={styles.trophy}>
            <Ionicons name="trophy" size={42} color={colors.amber} />
          </View>
          <Text style={styles.kicker}>STARDOM LEVEL UP!</Text>
          <Text style={styles.rank}>{levelUpRank}</Text>
          <Text style={styles.sub}>
            You just reached {levelUpXP.toLocaleString()} XP on Rhockstar Connect. Keep posting, chatting, and growing your streak!
          </Text>
          <GradientButton
            title="Awesome!"
            onPress={clearLevelUp}
            colors={gradients.brand}
            style={{ width: '100%' }}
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
    backgroundColor: 'rgba(2,6,23,0.82)',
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
    borderColor: colors.borderBrand,
  },
  trophy: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.amberSoft,
    borderWidth: 1.5,
    borderColor: 'rgba(245,158,11,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  kicker: { color: colors.amber, fontSize: 11.5, fontWeight: '900', letterSpacing: 1.4 },
  rank: { color: colors.white, fontSize: 30, fontWeight: '900' },
  sub: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20, textAlign: 'center', marginBottom: 6 },
});
