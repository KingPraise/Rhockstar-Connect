import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: 'By accessing or registering on Rhockstar Connect (mobile app, PWA, or rhockstarconnect.com), you agree to be bound by these Terms of Service and our Privacy Policy.',
  },
  {
    title: '2. Strict 18+ Eligibility',
    body: 'You must be at least 18 years old to create an account or use Rhockstar Connect. Providing a false date of birth is grounds for immediate account termination.',
  },
  {
    title: '3. Account Security & Accuracy',
    body: 'You are responsible for safeguarding your login credentials and ensuring your profile, employer representation, and contact details remain truthful and accurate.',
  },
  {
    title: '4. Community Conduct & Zero-Tolerance Content Rules',
    body: 'Harassment, hate speech, impersonation, non-consensual sexual content, child exploitation, Ponzi/crypto doubling scams, malware links, and violence are strictly prohibited.',
  },
  {
    title: '5. User-Generated Content License',
    body: 'You retain ownership of content you post, while granting Rhockstar Connect a worldwide, non-exclusive, royalty-free license to host, stream, and display your content within the platform.',
  },
  {
    title: '6. Automated & Human Moderation',
    body: 'Rhockstar Connect screens posts, comments, messages, and ads using automated safety filters and human review. Confirmed violations may result in content removal or permanent ban within 24 hours.',
  },
  {
    title: '7. Blocking, Reporting & User Safety',
    body: 'Members may block any user immediately to hide their content and prevent messaging, and may report abusive content, profiles, or job listings for administrative action.',
  },
  {
    title: '8. Careers, Job Listings & Employer Conduct',
    body: 'Employers must post genuine roles and never charge applicants fees for interviews, training, or job placement. Rhockstar Connect does not guarantee employment outcomes.',
  },
  {
    title: '9. 18+ Dating & Offline Meeting Safety',
    body: 'Rhockstar Connect does not conduct criminal background checks on members. Always exercise caution, communicate in-app first, meet in public places, and never send money to matches.',
  },
  {
    title: '10. Sponsored Advertisements',
    body: 'All sponsored ads are subject to administrative review before going live and must clearly comply with truth-in-advertising and community safety standards.',
  },
  {
    title: '11. Memberships, Pro/Elite Perks & Billing',
    body: 'Paid memberships (Pro & Elite) and ad campaigns purchased on rhockstarconnect.com grant access for the stated billing period and automatically revert to Free upon expiry unless renewed.',
  },
  {
    title: '12. Stardom XP, Streaks & Referral Rewards',
    body: 'Gamification XP and referral milestones are promotional community rewards. Automated bot signups, self-referrals, or spam activity forfeit rewards and may result in suspension.',
  },
  {
    title: '13. Intellectual Property',
    body: 'The Rhockstar Connect name, RC logo, visual interface, and software code are protected intellectual property and may not be copied, scraped, or reverse-engineered.',
  },
  {
    title: '14. Service Availability & Updates',
    body: 'We continuously improve Rhockstar Connect and may modify, pause, or update features or schedule maintenance as needed.',
  },
  {
    title: '15. Disclaimers & Limitation of Liability',
    body: 'Rhockstar Connect is provided "as is" without warranties of uninterrupted availability. To the fullest extent permitted by law, we are not liable for indirect damages or third-party user conduct.',
  },
  {
    title: '16. Account Termination & Voluntary Deletion',
    body: 'You may delete your account at any time in Settings. We reserve the right to suspend or terminate accounts that violate these Terms.',
  },
  {
    title: '17. Governing Law & Dispute Resolution',
    body: 'These Terms are governed by the laws of the Federal Republic of Nigeria. Any dispute not resolved amicably within 30 days shall be referred to arbitration at the Lagos Court of Arbitration.',
  },
];

export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [offsets, setOffsets] = useState<Record<number, number>>({});

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={21} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Terms of Service</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.tocWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 8 }}
        >
          {SECTIONS.map((s, idx) => (
            <Pressable
              key={s.title}
              style={styles.tocChip}
              onPress={() => {
                const y = offsets[idx];
                if (typeof y === 'number') {
                  scrollRef.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
                }
              }}
            >
              <Text style={styles.tocTxt}>§{idx + 1}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 18, gap: 13, paddingBottom: insets.bottom + 32 }}
      >
        <Text style={styles.updated}>Effective & Last Updated: December 2026</Text>
        {SECTIONS.map((s, idx) => (
          <View
            key={s.title}
            style={styles.card}
            onLayout={(e) => {
              const y = e.nativeEvent.layout.y;
              setOffsets((prev) => ({ ...prev, [idx]: y }));
            }}
          >
            <Text style={styles.secTitle}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: { color: colors.white, fontSize: 17, fontWeight: '900' },
  tocWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  tocChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tocTxt: { color: colors.brandBright, fontSize: 11.5, fontWeight: '800' },
  updated: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  secTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
});
