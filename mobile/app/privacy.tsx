import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../src/theme/colors';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect account details you provide (name, username, email, date of birth, location, profile media, posts, messages, and job applications) to deliver networking, career, and 18+ dating features.',
  },
  {
    title: '2. How We Use Your Data',
    body: 'Your information powers your social feed, job matching, verified 18+ dating discovery, real-time messaging, push notifications, and platform safety moderation.',
  },
  {
    title: '3. Age & Dating Safety',
    body: 'Rhockstar Connect is strictly for adults aged 18 and older. Dating profiles require state and city of residence and include built-in reporting and blocking tools.',
  },
  {
    title: '4. Data Security & Storage',
    body: 'Data is secured with Firebase Authentication, Firestore Security Rules, and cryptographically signed media uploads via Cloudinary.',
  },
  {
    title: '5. Account Deletion & Your Rights',
    body: 'You can permanently delete your account and associated data at any time from Settings → Delete Account or at https://rhockstarconnect.com/delete-account.',
  },
  {
    title: '6. Contact Us',
    body: 'For privacy questions or data requests, email support@rhockstarconnect.com.',
  },
];

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Privacy Policy</Text>
        <View style={{ width: 28 }} />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={styles.updated}>Effective: Rhockstar Connect</Text>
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
