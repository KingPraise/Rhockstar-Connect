import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

const SECTIONS = [
  {
    title: '1. Introduction & Scope',
    body: 'Rhockstar Connect ("we", "our", "us") respects your privacy and is committed to protecting your personal data across our mobile applications, Progressive Web App (PWA), and website (rhockstarconnect.com) in compliance with the Nigeria Data Protection Act (NDPA/NDPR) and global data protection standards.',
  },
  {
    title: '2. Category A — Account & Identity Data',
    body: 'We collect your full name, unique @username, email address, phone number (optional), date of birth (for 18+ verification), profile & cover photos, bio, headline, city/state/country, and authentication tokens.',
  },
  {
    title: '3. Category B — Social, Career & Dating Content',
    body: 'We store posts, photos, videos, polls, comments, direct messages, voice notes, community messages, uploaded CVs/resumes, job applications, dating photos, 15-second voice Vibe Checks, and dating prompts you voluntarily create.',
  },
  {
    title: '4. Category C — Technical & Device Data',
    body: 'We process device push notification tokens (FCM/APNs), online presence timestamps, subscription tier records, and aggregated anti-abuse/rate-limiting metadata.',
  },
  {
    title: '5. Legal Basis for Processing',
    body: 'We process your data based on contractual necessity (delivering your account), explicit consent (camera, gallery, microphone, push notifications, 18+ dating activation), and legitimate interest (platform safety and fraud prevention).',
  },
  {
    title: '6. How We Use Your Information',
    body: 'Your data powers social feed ranking, career skill-to-job match scores, employer ATS review, city/state 18+ dating discovery, real-time messaging, Stardom XP streaks, and security moderation.',
  },
  {
    title: '7. Public Visibility & Privacy Controls',
    body: 'You can set your profile visibility to Public, Connections Only, or Private in Edit Profile, and Pro/Elite members may enable Double-Blind Incognito Mode in Dating.',
  },
  {
    title: '8. Automated Safety & Moderation',
    body: 'We use two-tier automated pattern screening and user reporting to block financial scams, malicious links, harassment, and non-consensual content.',
  },
  {
    title: '9. Third-Party Infrastructure Processors',
    body: 'We use Google Firebase (authentication, database, cloud messaging) and Cloudinary (encrypted media storage and streaming). We never sell your personal data to data brokers.',
  },
  {
    title: '10. Payments & Billing Data',
    body: 'Membership and advertising payments completed on rhockstarconnect.com are processed by PCI-DSS certified payment gateways (Flutterwave). We do not store raw credit/debit card numbers.',
  },
  {
    title: '11. Local Storage & Caching',
    body: 'The mobile app caches your profile and recent feed items locally on your device solely to improve startup speed and offline resilience.',
  },
  {
    title: '12. Device Permissions',
    body: 'Camera, Photo Library, and Microphone permissions are requested only when you actively upload photos, save media, or record voice notes, and can be revoked anytime in your OS settings.',
  },
  {
    title: '13. Data Retention',
    body: 'Active account data is retained while your account remains open. When you delete your account, your profile and credentials are deleted immediately; anonymized fraud/tax audit logs are purged within 90 days.',
  },
  {
    title: '14. Strict 18+ Age Policy',
    body: 'Rhockstar Connect is strictly for adults aged 18 and older. Any account discovered to belong to a minor is immediately terminated and purged.',
  },
  {
    title: '15. International Data Transfers',
    body: 'Cloud servers operated by our infrastructure partners may process data outside Nigeria under industry-standard contractual safeguards and TLS encryption.',
  },
  {
    title: '16. Data Security Measures',
    body: 'All network traffic uses HTTPS/TLS encryption, server-verified Firebase ID tokens, signed media uploads, and strict Firestore collection access rules.',
  },
  {
    title: '17. Your Data Protection Rights (NDPA / GDPR)',
    body: 'You have the right to access, rectify, export, restrict, or permanently erase your personal data, and to withdraw consent at any time.',
  },
  {
    title: '18. Instant Account & Data Deletion',
    body: 'You can permanently delete your account inside Settings → Danger Zone → Delete My Account, or review full deletion options on our Account Deletion page.',
  },
  {
    title: '19. Contact & Data Protection Officer',
    body: 'For privacy inquiries, data access requests, or regulatory questions, contact support@rhockstarconnect.com.',
  },
];

export default function PrivacyPolicyScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [offsets, setOffsets] = useState<Record<number, number>>({});

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={21} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Privacy Policy</Text>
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
        <Text style={styles.updated}>Effective & Last Updated: December 2026 (NDPA Compliant)</Text>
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

        <Pressable style={styles.delBtn} onPress={() => router.push('/delete-account')}>
          <Ionicons name="trash-outline" size={17} color={colors.rose} />
          <Text style={styles.delTxt}>View Account & Data Deletion Instructions</Text>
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
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
  },
  delTxt: { color: colors.rose, fontSize: 13.5, fontWeight: '800' },
});
