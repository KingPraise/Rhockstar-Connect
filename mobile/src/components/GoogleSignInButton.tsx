import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { signInWithGoogleIdToken } from '../lib/auth';
import { colors } from '../theme/colors';

WebBrowser.maybeCompleteAuthSession();

const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

const IS_CONFIGURED = Boolean(
  Platform.OS === 'android'
    ? ANDROID_CLIENT_ID
    : Platform.OS === 'ios'
      ? IOS_CLIENT_ID
      : WEB_CLIENT_ID
);

function ConfiguredGoogleButton({
  label,
  referralCode,
  accountType,
}: {
  label: string;
  referralCode?: string;
  accountType?: 'standard' | 'employer';
}) {
  const [busy, setBusy] = useState(false);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: ANDROID_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    webClientId: WEB_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (!idToken) return;
      setBusy(true);
      void signInWithGoogleIdToken(idToken, { referralCode, accountType }).then((res) => {
        setBusy(false);
        if (res.success) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.replace('/(tabs)/feed');
        } else {
          Alert.alert('Google Sign-In Failed', res.error || 'Please try again.');
        }
      });
    }
  }, [response]);

  return (
    <Pressable
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}
      disabled={!request || busy}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        void promptAsync();
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <>
          <Ionicons name="logo-google" size={18} color="#ea4335" />
          <Text style={styles.text}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function GoogleSignInButton({
  label = 'Continue with Google',
  referralCode,
  accountType,
}: {
  label?: string;
  referralCode?: string;
  accountType?: 'standard' | 'employer';
}) {
  if (!IS_CONFIGURED) {
    return (
      <View style={styles.wrap}>
        <View style={styles.dividerRow}>
          <View style={styles.line} />
          <Text style={styles.orText}>OR</Text>
          <View style={styles.line} />
        </View>
        <Pressable
          style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}
          onPress={() => {
            Alert.alert(
              'Google OAuth Setup Needed',
              'To enable native Google Sign-In on this device:\n\n1. Enable Google in Firebase Authentication.\n2. Register your Android SHA-1 fingerprint (or iOS bundle ID) in Firebase Console.\n3. Add EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID to mobile/.env.local & GitHub Secrets.'
            );
          }}
        >
          <Ionicons name="logo-google" size={18} color="#ea4335" />
          <Text style={styles.text}>{label}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.dividerRow}>
        <View style={styles.line} />
        <Text style={styles.orText}>OR</Text>
        <View style={styles.line} />
      </View>
      <ConfiguredGoogleButton
        label={label}
        referralCode={referralCode}
        accountType={accountType}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { color: colors.textDim, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  text: { color: colors.white, fontSize: 14.5, fontWeight: '700' },
});
