import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

export default function NotFoundScreen() {
  return (
    <View style={styles.root}>
      <View style={styles.iconWrap}>
        <Ionicons name="compass-outline" size={44} color={colors.brandBright} />
      </View>
      <Text style={styles.code}>404</Text>
      <Text style={styles.title}>Page Not Found</Text>
      <Text style={styles.sub}>
        The screen or link you requested may have moved or no longer exists.
      </Text>
      <Pressable style={styles.btn} onPress={() => router.replace('/(tabs)/feed')}>
        <Ionicons name="home-outline" size={18} color={colors.white} />
        <Text style={styles.btnTxt}>Go to Home Feed</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  code: { color: colors.brandBright, fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  title: { color: colors.white, fontSize: 24, fontWeight: '900' },
  sub: { color: colors.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  btn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brand,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
  },
  btnTxt: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
});
