import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { registerUser } from '../../src/lib/auth';
import { formatDobIso } from '../../src/lib/age';
import { GradientButton } from '../../src/components/GradientButton';
import { GoogleSignInButton } from '../../src/components/GoogleSignInButton';
import { DatePickerModal } from '../../src/components/DatePickerModal';
import {
  checkPasswordRules,
  PasswordMatchBadge,
  PasswordStrengthChecklist,
} from '../../src/components/PasswordStrengthChecklist';
import { colors } from '../../src/theme/colors';

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ ref?: string; code?: string; referral?: string }>();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState<Date>(new Date(2000, 0, 1));
  const [dobSelected, setDobSelected] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [accountType, setAccountType] = useState<'standard' | 'employer'>('standard');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const prefill = params.ref || params.code || params.referral;
    if (typeof prefill === 'string' && prefill.trim()) {
      setReferralCode(prefill.trim().toLowerCase());
    }
  }, [params.ref, params.code, params.referral]);

  const allRulesPassed = checkPasswordRules(password).every((r) => r.passed);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const isDuplicateEmailErr = /already exists|email-already-in-use|already registered/i.test(error);
  const canSubmit =
    fullName.trim().length >= 2 &&
    username.trim().length >= 3 &&
    email.includes('@') &&
    dobSelected &&
    allRulesPassed &&
    passwordsMatch &&
    agreedTerms &&
    !loading;

  const handleRegister = async () => {
    if (!canSubmit) return;
    setError('');
    setLoading(true);
    try {
      const res = await registerUser({
        fullName,
        username,
        email,
        password,
        dob: formatDobIso(dob),
        referralCode,
        accountType,
      });
      if (res.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace('/(tabs)/feed');
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(res.error || 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#180d33', '#090d1f', '#040611']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 32 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo cleanly goes back to Welcome */}
          <Animated.View entering={FadeInUp.duration(320)} style={styles.topRow}>
            <Pressable style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color={colors.white} />
            </Pressable>
            <Pressable style={styles.logoWrap} onPress={() => router.replace('/welcome')}>
              <Image source={require('../../assets/logo-mark.png')} style={styles.logo} />
              <Text style={styles.brand}>
                Rhockstar <Text style={{ color: colors.brandBright }}>Connect</Text>
              </Text>
            </Pressable>
            <View style={{ width: 38 }} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).duration(340)} style={{ marginBottom: 18 }}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join the network for careers, communities, and relationships.</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(360)} style={styles.card}>
            {Boolean(error) && (
              <View style={[styles.errorBox, { flexDirection: 'column', alignItems: 'flex-start' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="alert-circle" size={18} color={colors.rose} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
                {isDuplicateEmailErr && (
                  <Pressable
                    onPress={() => router.replace('/(auth)/login')}
                    style={{
                      marginTop: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 9,
                      backgroundColor: colors.brand,
                    }}
                  >
                    <Text style={{ color: colors.white, fontSize: 12.5, fontWeight: '800' }}>
                      Log In to your Account →
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Account type */}
            <View style={styles.segment}>
              {(['standard', 'employer'] as const).map((t) => {
                const active = accountType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setAccountType(t)}
                    style={[styles.segmentBtn, active && styles.segmentActive]}
                  >
                    <Ionicons
                      name={t === 'standard' ? 'person-outline' : 'business-outline'}
                      size={15}
                      color={active ? colors.white : colors.textMuted}
                    />
                    <Text style={[styles.segmentText, active && { color: colors.white }]}>
                      {t === 'standard' ? 'Personal' : 'Employer'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Full Name</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="person-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="John Doe"
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  importantForAutofill="yes"
                  value={fullName}
                  onChangeText={setFullName}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Username</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="at" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="yourhandle"
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username-new"
                  textContentType="username"
                  importantForAutofill="yes"
                  value={username}
                  onChangeText={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.textDim}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  importantForAutofill="yes"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Date of Birth (Used for 18+ Safety)</Text>
              <Pressable
                style={styles.inputWrap}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={18} color={colors.brandBright} />
                <Text style={[styles.input, { color: dobSelected ? colors.white : colors.textDim, paddingVertical: 14 }]}>
                  {dobSelected ? formatDobIso(dob) : 'Select your date of birth'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </Pressable>
              {showDatePicker && (
                <DatePickerModal
                  visible={showDatePicker}
                  value={dob}
                  maxYear={new Date().getFullYear() - 18}
                  title="Date of Birth"
                  onSelect={(selected) => {
                    setDob(selected);
                    setDobSelected(true);
                  }}
                  onClose={() => setShowDatePicker(false)}
                />
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="Create a strong password"
                  placeholderTextColor={colors.textDim}
                  secureTextEntry={!showPass}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  value={password}
                  onChangeText={setPassword}
                />
                <Pressable onPress={() => setShowPass(!showPass)} hitSlop={8}>
                  <Ionicons
                    name={showPass ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
              {/* LIVE PASSWORD CHECKLIST */}
              <PasswordStrengthChecklist password={password} />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Confirm Password</Text>
              <View
                style={[
                  styles.inputWrap,
                  confirmPassword.length > 0 && {
                    borderColor: passwordsMatch ? colors.emerald : colors.rose,
                  },
                ]}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="Re-enter your password"
                  placeholderTextColor={colors.textDim}
                  secureTextEntry={!showConfirm}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <Pressable onPress={() => setShowConfirm(!showConfirm)} hitSlop={8}>
                  <Ionicons
                    name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
              {/* LIVE CONFIRM PASSWORD MATCH INDICATOR */}
              <PasswordMatchBadge password={password} confirmPassword={confirmPassword} />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Referral Code (Optional)</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="gift-outline" size={18} color={colors.textDim} />
                <TextInput
                  style={styles.input}
                  placeholder="Friend's username"
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="none"
                  value={referralCode}
                  onChangeText={setReferralCode}
                />
              </View>
            </View>

            {/* Mandatory Terms & Privacy Agreement */}
            <Pressable
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 2 }}
              onPress={() => setAgreedTerms(!agreedTerms)}
            >
              <Ionicons
                name={agreedTerms ? 'checkbox' : 'square-outline'}
                size={20}
                color={agreedTerms ? colors.brandBright : colors.textDim}
              />
              <Text style={{ flex: 1, color: colors.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                I confirm I am 18+ and agree to the{' '}
                <Text
                  style={{ color: colors.brandBright, fontWeight: '800' }}
                  onPress={() => router.push('/terms')}
                >
                  Terms of Service
                </Text>{' '}
                and{' '}
                <Text
                  style={{ color: colors.brandBright, fontWeight: '800' }}
                  onPress={() => router.push('/privacy')}
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </Pressable>

            <GradientButton
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              disabled={!canSubmit}
              style={{ marginTop: 6 }}
            />

            <GoogleSignInButton
              label="Continue with Google"
              referralCode={referralCode}
              accountType={accountType}
            />
          </Animated.View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/(auth)/login')}>
              <Text style={styles.footerLink}>Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, paddingHorizontal: 20 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brand: { fontSize: 17, fontWeight: '800', color: colors.white },
  title: { fontSize: 28, fontWeight: '900', color: colors.white, letterSpacing: -0.5 },
  subtitle: { fontSize: 13.5, color: colors.textMuted, marginTop: 4 },
  card: {
    backgroundColor: 'rgba(19,28,49,0.88)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.roseSoft,
    borderColor: 'rgba(244,63,94,0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { color: '#fda4af', fontSize: 13, fontWeight: '600', flex: 1 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.input,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  segmentActive: { backgroundColor: colors.brand },
  segmentText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  field: { gap: 6 },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  input: { flex: 1, color: colors.white, fontSize: 14.5 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
  footerText: { color: colors.textMuted, fontSize: 14 },
  footerLink: { color: colors.brandBright, fontSize: 14, fontWeight: '800' },
});
