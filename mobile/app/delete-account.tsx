import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';
import { colors } from '../src/theme/colors';

export default function DeleteAccountInfoScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={21} color={colors.white} />
        </Pressable>
        <Text style={styles.title}>Account & Data Deletion</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: 18,
          gap: 14,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <View style={styles.heroCard}>
          <Ionicons name="shield-checkmark-outline" size={28} color={colors.rose} />
          <Text style={styles.heroTitle}>Rhockstar Connect Deletion Policy</Text>
          <Text style={styles.heroSub}>
            You have complete control over your Rhockstar Connect account and personal data at any time.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>Option 1: Instant In-App Deletion (Recommended)</Text>
          <Text style={styles.body}>
            1. Sign in to Rhockstar Connect.{'\n'}
            2. Open Profile → Settings (gear icon).{'\n'}
            3. Scroll to Danger Zone and tap "Delete My Account Permanently".{'\n'}
            4. Confirm deletion — your Firebase Authentication account and Firestore user profile are permanently deleted immediately.
          </Text>
          {user ? (
            <Pressable style={styles.ctaBtn} onPress={() => router.push('/settings')}>
              <Ionicons name="settings-outline" size={17} color={colors.white} />
              <Text style={styles.ctaTxt}>Open Settings to Delete Account</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.ctaBtn} onPress={() => router.push('/(auth)/login')}>
              <Ionicons name="log-in-outline" size={17} color={colors.white} />
              <Text style={styles.ctaTxt}>Sign In to Delete Account</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>Option 2: Email Deletion Request (If Unable to Log In)</Text>
          <Text style={styles.body}>
            If you no longer have access to your device or login credentials, email our Data Protection team from your registered email address with the subject "Account Deletion Request". Requests are completed within 7 business days.
          </Text>
          <Pressable
            style={styles.mailBtn}
            onPress={() =>
              void Linking.openURL(
                'mailto:support@rhockstarconnect.com?subject=Account%20Deletion%20Request'
              )
            }
          >
            <Ionicons name="mail-outline" size={17} color={colors.brandBright} />
            <Text style={styles.mailTxt}>support@rhockstarconnect.com</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>What Data Is Deleted vs. Retained</Text>
          <Text style={styles.body}>
            • Immediately Deleted: Profile record, authentication credentials, saved posts, dating profile & photos, push notification tokens, and active session data.{'\n\n'}
            • Retained for Legal/Security Compliance (up to 90 days): Anonymized anti-fraud audit logs and financial payment receipts required by tax and payment regulations.
          </Text>
        </View>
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
  heroCard: {
    backgroundColor: colors.roseSoft,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    gap: 6,
  },
  heroTitle: { color: colors.white, fontSize: 16.5, fontWeight: '900' },
  heroSub: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  secTitle: { color: colors.white, fontSize: 15, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.rose,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  ctaTxt: { color: colors.white, fontSize: 13.5, fontWeight: '800' },
  mailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brandSoft,
    borderWidth: 1,
    borderColor: colors.borderBrand,
    paddingVertical: 11,
    borderRadius: 12,
  },
  mailTxt: { color: colors.brandBright, fontSize: 13.5, fontWeight: '800' },
});
