import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

const SECTIONS = [
  {
    title: '1. Eligibility (18+)',
    body: 'By creating a Rhockstar Connect account, you confirm you are at least 18 years old and agree to provide accurate registration information.',
  },
  {
    title: '2. Community & Content Standards',
    body: 'Harassment, hate speech, impersonation, scams, non-consensual content, and illegal activity are strictly prohibited and may result in immediate account suspension.',
  },
  {
    title: '3. User-Generated Content & Moderation',
    body: 'You retain ownership of content you post, while granting Rhockstar Connect a license to display it within the platform. Users can report or block abusive accounts at any time.',
  },
  {
    title: '4. Jobs & Sponsored Advertisements',
    body: 'Employers must post genuine vacancies and mark filled roles promptly. Sponsored adverts are subject to administrative review before publication.',
  },
  {
    title: '5. Termination',
    body: 'You may delete your account anytime in Settings. Rhockstar Connect may suspend accounts that violate these Terms or endanger community safety.',
  },
];

export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Terms of Service</Text>
        <View style={{ width: 28 }} />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={styles.updated}>Rhockstar Connect Platform Terms</Text>
        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.card}>
            <Text style={styles.h}>{s.title}</Text>
            <Text style={styles.p}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 14, gap: 10 },
  updated: { color: colors.textMuted, fontSize: 12, marginLeft: 4 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 6 },
  h: { color: colors.white, fontSize: 14.5, fontWeight: '800' },
  p: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
});
