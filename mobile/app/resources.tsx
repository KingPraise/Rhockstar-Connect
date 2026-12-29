import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

const CAREER_GUIDES = [
  {
    title: 'Craft a Standout Profile Headline',
    body: 'Combine your role, niche, and measurable value — e.g. "Full-Stack Developer building scalable fintech tools".',
  },
  {
    title: 'Ace Remote & Hybrid Interviews',
    body: 'Use the STAR method (Situation, Task, Action, Result) and prepare 2 thoughtful questions about team KPIs.',
  },
  {
    title: 'Boost Your Job Match Score',
    body: 'List exact skills on your Edit Profile screen so Rhockstar matches your profile accurately to verified openings.',
  },
];

const DATING_GUIDES = [
  {
    title: 'Meet Safely in Public Spaces',
    body: 'For first meetings, pick well-lit public venues, tell a trusted friend your plans, and arrange your own transport.',
  },
  {
    title: 'Use Report & Block Immediately',
    body: 'Never send money or OTP codes to someone you met online. Tap Report or Block on any profile if anything feels off.',
  },
  {
    title: 'Stand Out with a 15s Vibe Check',
    body: 'Profiles with a recorded voice introduction and accurate city/state earn significantly higher quality matches.',
  },
];

export default function ResourcesScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'career' | 'dating'>('career');
  const items = tab === 'career' ? CAREER_GUIDES : DATING_GUIDES;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Resource Hub</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.segWrap}>
        <View style={styles.seg}>
          <Pressable
            style={[styles.segBtn, tab === 'career' && styles.segActiveCyan]}
            onPress={() => setTab('career')}
          >
            <Text style={[styles.segText, tab === 'career' && { color: colors.white }]}>Career Tips</Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'dating' && styles.segActiveRose]}
            onPress={() => setTab('dating')}
          >
            <Text style={[styles.segText, tab === 'dating' && { color: colors.white }]}>Dating Safety</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        {items.map((g, idx) => (
          <View key={g.title} style={styles.card}>
            <View style={styles.numRow}>
              <View style={[styles.badge, { backgroundColor: tab === 'career' ? colors.cyanSoft : colors.roseSoft }]}>
                <Text style={{ color: tab === 'career' ? colors.cyan : colors.rose, fontWeight: '900', fontSize: 12 }}>
                  0{idx + 1}
                </Text>
              </View>
              <Text style={styles.cardTitle}>{g.title}</Text>
            </View>
            <Text style={styles.cardBody}>{g.body}</Text>
          </View>
        ))}

        <Pressable
          style={styles.webLink}
          onPress={() =>
            void Linking.openURL(
              tab === 'career'
                ? 'https://rhockstarconnect.com/resources/career'
                : 'https://rhockstarconnect.com/resources/dating'
            )
          }
        >
          <Ionicons name="globe-outline" size={18} color={colors.brandBright} />
          <Text style={styles.webLinkText}>Open full web guide</Text>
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
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  segWrap: { padding: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  seg: { flexDirection: 'row', backgroundColor: colors.input, borderRadius: 12, padding: 3, gap: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segActiveCyan: { backgroundColor: '#0284c7' },
  segActiveRose: { backgroundColor: colors.rose },
  segText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  scroll: { padding: 14, gap: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  numRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: colors.white, fontSize: 15, fontWeight: '800', flex: 1 },
  cardBody: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  webLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
  },
  webLinkText: { color: colors.white, fontSize: 13.5, fontWeight: '700' },
});
